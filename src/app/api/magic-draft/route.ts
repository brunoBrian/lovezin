import { cookies, headers } from "next/headers";
import { Output, streamText } from "ai";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  buildMagicDraftPrompts,
  MagicDraftOutputSchema,
  type MagicDraftAnswer,
} from "@/lib/ai/narrator";
import {
  AiUnavailableError,
  estimateCostUsdMicros,
  getAiLanguageModel,
  isAiConfigured,
} from "@/lib/ai/provider";
import { checkAiQuota, hashIp, recordAiUsage } from "@/lib/ai/quota";
import { getPlan, PLANS, type PlanId } from "@/lib/plans";
import { getOccasion, type Tone } from "@/occasions";
import { DRAFT_SESSION_COOKIE, verifyDraftToken } from "@/lib/session";

const RequestBodySchema = z.object({
  storyId: z.string().trim().min(1),
  toneId: z.string().trim().min(1).optional(),
  answers: z
    .array(
      z.object({
        questionId: z.string().trim().min(1),
        answer: z.string().trim().min(1).max(2000),
      })
    )
    .min(1),
});

function jsonResponse(
  body: Record<string, unknown>,
  status: number
): Response {
  return Response.json(body, { status });
}

function getClientIp(hdrs: Headers): string {
  const forwardedFor = hdrs.get("x-forwarded-for");
  const firstForwarded = forwardedFor?.split(",")[0]?.trim();
  const realIp = hdrs.get("x-real-ip")?.trim();
  return firstForwarded || realIp || "unknown";
}

function resolveTone(
  tones: Tone[],
  toneId?: string
): Tone | null {
  if (!toneId) return tones[0] ?? null;
  return tones.find((t) => t.id === toneId) ?? null;
}

function toPlanIdOrNull(planId: string | null): PlanId | null {
  if (planId && planId in PLANS) return planId as PlanId;
  return null;
}

export async function POST(req: Request) {
  // --- Parse body ---
  let body: z.infer<typeof RequestBodySchema>;
  try {
    const raw: unknown = await req.json();
    const parsed = RequestBodySchema.safeParse(raw);
    if (!parsed.success) {
      return jsonResponse(
        { status: "error", message: "Dados inválidos." },
        400
      );
    }
    body = parsed.data;
  } catch {
    return jsonResponse(
      { status: "error", message: "Corpo da requisição inválido." },
      400
    );
  }

  // --- Auth ---
  const store = await cookies();
  const token = store.get(DRAFT_SESSION_COOKIE)?.value;
  const sessionStoryId = token ? verifyDraftToken(token) : null;

  if (!sessionStoryId || sessionStoryId !== body.storyId) {
    return jsonResponse(
      { status: "error", code: "UNAUTHORIZED", message: "Sessão inválida." },
      401
    );
  }

  const story = await prisma.story.findUnique({
    where: { id: body.storyId },
    select: {
      id: true,
      shortCode: true,
      occasionId: true,
      status: true,
      planId: true,
      editUntil: true,
      recipientNames: true,
      creatorName: true,
    },
  });

  if (!story) {
    return jsonResponse(
      { status: "error", code: "NOT_FOUND", message: "História não encontrada." },
      404
    );
  }

  if (
    story.status === "PAID" &&
    story.editUntil !== null &&
    story.editUntil.getTime() <= Date.now()
  ) {
    return jsonResponse(
      { status: "error", code: "EDIT_WINDOW_EXPIRED", message: "O prazo de edição encerrou." },
      403
    );
  }

  // --- Occasion & tone ---
  const occasion = getOccasion(story.occasionId);
  if (!occasion) {
    return jsonResponse(
      { status: "error", code: "NOT_FOUND", message: "Ocasião não encontrada." },
      404
    );
  }

  const tone = resolveTone(occasion.ai.tones, body.toneId);
  if (!tone) {
    return jsonResponse(
      { status: "error", code: "VALIDATION_ERROR", message: "Tom de escrita inválido." },
      400
    );
  }

  // --- Validate answers against occasion questions ---
  const answersMap = new Map(
    body.answers.map((a) => [a.questionId, a.answer])
  );
  const magicAnswers: MagicDraftAnswer[] = [];

  for (const question of occasion.magicDraftQuestions) {
    const answer = answersMap.get(question.id)?.trim() ?? "";
    if (question.required && answer.length === 0) {
      return jsonResponse(
        {
          status: "error",
          code: "VALIDATION_ERROR",
          message: "Responda todas as perguntas obrigatórias.",
        },
        400
      );
    }
    if (answer.length > 0) {
      magicAnswers.push({
        questionId: question.id,
        prompt: question.prompt,
        answer,
      });
    }
  }

  if (magicAnswers.length === 0) {
    return jsonResponse(
      { status: "error", code: "VALIDATION_ERROR", message: "Responda às perguntas." },
      400
    );
  }

  // --- AI availability ---
  if (!isAiConfigured()) {
    return jsonResponse(
      { status: "unavailable", message: "A IA está temporariamente indisponível." },
      503
    );
  }

  // --- Quota ---
  const hdrs = await headers();
  const ipHash = hashIp(getClientIp(hdrs));
  const planId = toPlanIdOrNull(story.planId);

  const quota = await checkAiQuota({
    storyId: story.id,
    storyStatus: story.status as "DRAFT" | "AWAITING_PAYMENT" | "PAID",
    planId,
    feature: "magic_draft",
    ipHash,
  });

  if (!quota.allowed) {
    const messages: Record<string, string> = {
      DRAFT_LIMIT:
        "Você já usou o rascunho mágico gratuito deste rascunho. Escolha o plano Completo ou Inesquecível para gerar mais.",
      IP_DAILY_LIMIT:
        "Você atingiu o limite diário gratuito de uso da IA neste dispositivo.",
      PLAN_LIMIT:
        "Este recurso não está disponível no seu plano atual.",
      GLOBAL_BUDGET:
        "A IA atingiu o limite diário de uso no momento.",
    };
    return jsonResponse(
      {
        status: "quota_exceeded",
        reason: quota.reason,
        message: messages[quota.reason] ?? "Cota de IA excedida.",
      },
      429
    );
  }

  // --- Plan moment limit pre-check ---
  if (story.status === "PAID" && planId) {
    const plan = getPlan(planId);
    if (plan.maxMoments !== null) {
      const existingCount = await prisma.moment.count({
        where: { storyId: story.id },
      });
      if (existingCount >= plan.maxMoments) {
        return jsonResponse(
          {
            status: "error",
            code: "PLAN_LIMIT_EXCEEDED",
            message: `Seu plano permite no máximo ${plan.maxMoments} momentos.`,
          },
          403
        );
      }
    }
  }

  // --- Build prompts ---
  const { system, prompt } = buildMagicDraftPrompts({
    occasion,
    tone,
    recipientNames: story.recipientNames as string[],
    creatorName: story.creatorName,
    answers: magicAnswers,
  });

  // --- Stream AI response ---
  const { model, config } = getAiLanguageModel();

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      function send(data: Record<string, unknown>) {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(data)}\n\n`)
        );
      }

      try {
        const aiResult = streamText({
          model,
          system,
          prompt,
          output: Output.object({ schema: MagicDraftOutputSchema }),
          maxOutputTokens: 1600,
          maxRetries: 0,
        });

        // Forward text chunks as SSE events to keep connection alive
        for await (const _chunk of aiResult.textStream) {
          send({ status: "generating" });
        }

        const finalObject = await aiResult.output;
        if (!finalObject) {
          throw new Error("AI did not return a valid object");
        }

        const usage = await aiResult.usage;

        // Record AI usage
        const inputTokens = usage.inputTokens ?? 0;
        const outputTokens = usage.outputTokens ?? 0;
        const costUsdMicros = estimateCostUsdMicros(
          config.modelId,
          inputTokens,
          outputTokens
        );

        await recordAiUsage({
          storyId: story.id,
          feature: "magic_draft",
          model: config.modelId,
          inputTokens,
          outputTokens,
          costUsdMicros,
          ipHash,
        });

        send({
          status: "done",
          data: {
            intro: finalObject.intro,
            moments: finalObject.moments.map((m) => ({
              title: m.title,
              text: m.text,
              date: m.date ?? null,
            })),
            epilogue: finalObject.epilogue,
          },
          tone: tone.id,
          remaining: Math.max(0, quota.remaining - 1),
        });
      } catch (error) {
        const isUnavailable =
          error instanceof AiUnavailableError ||
          (error instanceof Error &&
            (error.name === "AI_NoObjectGeneratedError" ||
              error.name === "AI_NoOutputGeneratedError" ||
              error.name === "AI_JSONParseError" ||
              error.name === "AI_TypeValidationError"));

        console.error("Magic draft streaming error:", error);

        send({
          status: isUnavailable ? "unavailable" : "error",
          message: "A IA está temporariamente indisponível. Tente novamente.",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
