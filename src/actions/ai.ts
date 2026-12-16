"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  AiOutputValidationError,
  generateMagicDraft,
  generateMomentFromPhoto,
  generateMomentRewrites,
  generateNarrativeArc,
  generatePoemOrLetter,
  generateTimelineFromFreeText,
  spellCheckTexts,
  type MagicDraftAnswer,
  type PhotoMomentSuggestion,
} from "@/lib/ai/narrator";
import { getStorage } from "@/lib/storage";
import {
  AiUnavailableError,
  isAiConfigured,
  type AiQuotaDenialReason,
} from "@/lib/ai/provider";
import {
  checkAiQuota,
  hashIp,
  recordAiUsage,
  type AiFeature,
} from "@/lib/ai/quota";
import { getPlan, PLANS, type PlanId } from "@/lib/plans";
import { getOccasion, type OccasionConfig, type Tone } from "@/occasions";
import {
  authorizeStoryMutation,
  revalidateStoryIfPaid,
  type ActionErrorCode,
  type ActionResult,
} from "./_shared";

export type AiActionErrorCode =
  | ActionErrorCode
  | "AI_OUTPUT_INVALID"
  | "INSUFFICIENT_MOMENTS";

export type RewriteActionState =
  | { status: "idle" }
  | {
      status: "success";
      versions: [string, string, string];
      tone: string;
      remaining: number;
    }
  | {
      status: "quota_exceeded";
      reason: AiQuotaDenialReason;
      message: string;
    }
  | {
      status: "unavailable";
      message: string;
    }
  | {
      status: "error";
      code?: AiActionErrorCode;
      message: string;
    };

export interface GeneratedDraftMoment {
  id: string;
  title: string;
  text: string;
  date: string | null;
  position: number;
}

export type MagicDraftActionState =
  | { status: "idle" }
  | {
      status: "success";
      intro: string;
      epilogue: string;
      moments: GeneratedDraftMoment[];
      tone: string;
      remaining: number;
    }
  | {
      status: "quota_exceeded";
      reason: AiQuotaDenialReason;
      message: string;
    }
  | {
      status: "unavailable";
      message: string;
    }
  | {
      status: "error";
      code?: AiActionErrorCode;
      message: string;
    };

export type NarrativeArcActionState =
  | { status: "idle" }
  | {
      status: "success";
      intro: string;
      epilogue: string;
      transitions: Array<{ momentId: string; transition: string }>;
      tone: string;
      remaining: number;
    }
  | {
      status: "quota_exceeded";
      reason: AiQuotaDenialReason;
      message: string;
    }
  | {
      status: "unavailable";
      message: string;
    }
  | {
      status: "error";
      code?: AiActionErrorCode;
      message: string;
    };

const AI_UNAVAILABLE_MESSAGE =
  "A IA está temporariamente indisponível. Você pode continuar escrevendo e editando sua história normalmente.";

const RewriteFormSchema = z.object({
  storyId: z.string().trim().min(1),
  text: z.string().trim().min(1).max(5000),
  title: z.string().trim().max(200).optional(),
  date: z.string().trim().max(100).optional(),
  toneId: z.string().trim().min(1).optional(),
});

const StoryWithToneFormSchema = z.object({
  storyId: z.string().trim().min(1),
  toneId: z.string().trim().min(1).optional(),
});

const JsonAnswersArraySchema = z.array(
  z.object({
    questionId: z.string().trim().min(1),
    answer: z.string().trim().max(2000),
  })
);

const JsonAnswersRecordSchema = z.record(
  z.string().trim().min(1),
  z.string().trim().max(2000)
);

function getFormString(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

async function getClientIpHash(): Promise<string> {
  const hdrs = await headers();
  const forwardedFor = hdrs.get("x-forwarded-for");
  const firstForwarded = forwardedFor?.split(",")[0]?.trim();
  const realIp = hdrs.get("x-real-ip")?.trim();
  const ip = firstForwarded || realIp || "unknown";
  return hashIp(ip);
}

function resolveTone(
  occasion: OccasionConfig,
  toneId?: string
): Tone | null {
  if (!toneId) {
    return occasion.ai.tones[0] ?? null;
  }
  return occasion.ai.tones.find((tone) => tone.id === toneId) ?? null;
}

function getQuotaExceededMessage(
  reason: AiQuotaDenialReason,
  feature: AiFeature
): string {
  switch (reason) {
    case "DRAFT_LIMIT":
      if (feature === "arc") {
        return "O arco narrativo completo fica disponível nos planos Completo e Inesquecível.";
      }
      if (feature === "magic_draft") {
        return "Você já usou o rascunho mágico gratuito deste rascunho. Escolha o plano Completo ou Inesquecível para gerar mais.";
      }
      return "Você atingiu o limite de reescritas gratuitas neste rascunho. Escolha o plano Completo ou Inesquecível para continuar usando a IA.";
    case "IP_DAILY_LIMIT":
      return "Você atingiu o limite diário gratuito de uso da IA neste dispositivo. Tente novamente amanhã ou desbloqueie um plano.";
    case "PLAN_LIMIT":
      return "Este recurso ou limite de IA não está disponível no seu plano atual. Faça upgrade para o plano Completo ou Inesquecível.";
    case "GLOBAL_BUDGET":
      return "A IA atingiu o limite diário de uso no momento. Você ainda pode escrever e editar sua história normalmente.";
  }
}

type SafeAiCallResult<T> =
  | { ok: true; value: T }
  | { ok: false; state: { status: "unavailable"; message: string } }
  | {
      ok: false;
      state: { status: "error"; code: AiActionErrorCode; message: string };
    };

async function callAiSafely<T>(fn: () => Promise<T>): Promise<SafeAiCallResult<T>> {
  try {
    const value = await fn();
    return { ok: true, value };
  } catch (error) {
    if (error instanceof AiOutputValidationError) {
      return {
        ok: false,
        state: {
          status: "error",
          code: "AI_OUTPUT_INVALID",
          message: error.message,
        },
      };
    }

    if (error instanceof AiUnavailableError) {
      return {
        ok: false,
        state: {
          status: "unavailable",
          message: AI_UNAVAILABLE_MESSAGE,
        },
      };
    }

    console.error("AI provider call failed:", error);
    return {
      ok: false,
      state: {
        status: "unavailable",
        message: AI_UNAVAILABLE_MESSAGE,
      },
    };
  }
}

function toPlanIdOrNull(planId: string | null): PlanId | null {
  if (planId && planId in PLANS) {
    return planId as PlanId;
  }
  return null;
}

function parseMagicDraftAnswers(
  formData: FormData,
  occasion: OccasionConfig
): { ok: true; answers: MagicDraftAnswer[] } | { ok: false; message: string } {
  const answersById = new Map<string, string>();
  const rawJson = getFormString(formData, "answers");

  if (rawJson) {
    try {
      const parsedJson: unknown = JSON.parse(rawJson);
      const asArray = JsonAnswersArraySchema.safeParse(parsedJson);
      if (asArray.success) {
        for (const item of asArray.data) {
          answersById.set(item.questionId, item.answer);
        }
      } else {
        const asRecord = JsonAnswersRecordSchema.safeParse(parsedJson);
        if (!asRecord.success) {
          return {
            ok: false,
            message: "As respostas enviadas para o rascunho mágico são inválidas.",
          };
        }
        for (const [questionId, answer] of Object.entries(asRecord.data)) {
          answersById.set(questionId, answer);
        }
      }
    } catch {
      return {
        ok: false,
        message: "Não foi possível ler as respostas enviadas.",
      };
    }
  } else {
    for (const question of occasion.magicDraftQuestions) {
      const val =
        getFormString(formData, `answer_${question.id}`) ??
        getFormString(formData, question.id);
      if (val !== undefined) {
        if (val.length > 2000) {
          return {
            ok: false,
            message: "Uma das respostas ultrapassou o limite de 2.000 caracteres.",
          };
        }
        answersById.set(question.id, val);
      }
    }
  }

  const answers: MagicDraftAnswer[] = [];
  for (const question of occasion.magicDraftQuestions) {
    const answer = answersById.get(question.id)?.trim() ?? "";
    if (question.required && answer.length === 0) {
      return {
        ok: false,
        message: "Responda todas as perguntas obrigatórias para gerar o rascunho mágico.",
      };
    }
    if (answer.length > 0) {
      answers.push({
        questionId: question.id,
        prompt: question.prompt,
        answer,
      });
    }
  }

  if (answers.length === 0) {
    return {
      ok: false,
      message: "Responda às perguntas para gerar o rascunho mágico.",
    };
  }

  return { ok: true, answers };
}

/**
 * Generates 3 alternative rewrites for a moment without overwriting the moment in the database.
 * Compatible with React 19 `useActionState`.
 */
export async function rewriteMomentWithAiAction(
  _prevState: RewriteActionState,
  formData: FormData
): Promise<RewriteActionState> {
  try {
    const parsed = RewriteFormSchema.safeParse({
      storyId: getFormString(formData, "storyId") ?? "",
      text: getFormString(formData, "text") ?? "",
      title: getFormString(formData, "title"),
      date: getFormString(formData, "date"),
      toneId:
        getFormString(formData, "toneId") ?? getFormString(formData, "tone"),
    });

    if (!parsed.success) {
      return {
        status: "error",
        code: "VALIDATION_ERROR",
        message: "Informe o texto do momento para reescrever com a IA.",
      };
    }

    const auth = await authorizeStoryMutation(parsed.data.storyId);
    if (!auth.ok) {
      return {
        status: "error",
        code: auth.code,
        message: auth.error,
      };
    }

    const occasion = getOccasion(auth.story.occasionId);
    if (!occasion) {
      return {
        status: "error",
        code: "NOT_FOUND",
        message: "Ocasião da história não encontrada.",
      };
    }

    const tone = resolveTone(occasion, parsed.data.toneId);
    if (!tone) {
      return {
        status: "error",
        code: "VALIDATION_ERROR",
        message: "Tom de escrita inválido para esta ocasião.",
      };
    }

    if (!isAiConfigured()) {
      return {
        status: "unavailable",
        message: AI_UNAVAILABLE_MESSAGE,
      };
    }

    const ipHash = await getClientIpHash();
    const quota = await checkAiQuota({
      storyId: auth.story.id,
      storyStatus: auth.story.status,
      planId: toPlanIdOrNull(auth.story.planId),
      feature: "rewrite",
      ipHash,
    });

    if (!quota.allowed) {
      return {
        status: "quota_exceeded",
        reason: quota.reason,
        message: getQuotaExceededMessage(quota.reason, "rewrite"),
      };
    }

    const storyContext = await prisma.story.findUnique({
      where: { id: auth.story.id },
      select: {
        recipientNames: true,
        creatorName: true,
      },
    });

    const aiResult = await callAiSafely(() =>
      generateMomentRewrites({
        occasion,
        tone,
        text: parsed.data.text,
        title: parsed.data.title ?? null,
        date: parsed.data.date ?? null,
        recipientNames: storyContext?.recipientNames ?? [],
        creatorName: storyContext?.creatorName ?? null,
      })
    );

    if (!aiResult.ok) {
      return aiResult.state;
    }

    await recordAiUsage({
      storyId: auth.story.id,
      feature: "rewrite",
      model: aiResult.value.usage.model,
      inputTokens: aiResult.value.usage.inputTokens,
      outputTokens: aiResult.value.usage.outputTokens,
      costUsdMicros: aiResult.value.usage.costUsdMicros,
      ipHash,
    });

    return {
      status: "success",
      versions: aiResult.value.versions,
      tone: tone.id,
      remaining: Math.max(0, quota.remaining - 1),
    };
  } catch (error) {
    console.error("Unexpected error in rewriteMomentWithAiAction:", error);
    return {
      status: "error",
      code: "INTERNAL_ERROR",
      message: "Não foi possível processar sua solicitação agora. Tente novamente.",
    };
  }
}

/**
 * Generates an editable story draft (intro, 3-5 moments, epilogue) from the occasion's
 * 5 magic-draft answers and persists it in a single transaction.
 * Compatible with React 19 `useActionState`.
 */
export async function generateMagicDraftAction(
  _prevState: MagicDraftActionState,
  formData: FormData
): Promise<MagicDraftActionState> {
  try {
    const parsed = StoryWithToneFormSchema.safeParse({
      storyId: getFormString(formData, "storyId") ?? "",
      toneId:
        getFormString(formData, "toneId") ?? getFormString(formData, "tone"),
    });

    if (!parsed.success) {
      return {
        status: "error",
        code: "VALIDATION_ERROR",
        message: "Identificador de história inválido.",
      };
    }

    const auth = await authorizeStoryMutation(parsed.data.storyId);
    if (!auth.ok) {
      return {
        status: "error",
        code: auth.code,
        message: auth.error,
      };
    }

    const occasion = getOccasion(auth.story.occasionId);
    if (!occasion) {
      return {
        status: "error",
        code: "NOT_FOUND",
        message: "Ocasião da história não encontrada.",
      };
    }

    const tone = resolveTone(occasion, parsed.data.toneId);
    if (!tone) {
      return {
        status: "error",
        code: "VALIDATION_ERROR",
        message: "Tom de escrita inválido para esta ocasião.",
      };
    }

    const parsedAnswers = parseMagicDraftAnswers(formData, occasion);
    if (!parsedAnswers.ok) {
      return {
        status: "error",
        code: "VALIDATION_ERROR",
        message: parsedAnswers.message,
      };
    }

    if (!isAiConfigured()) {
      return {
        status: "unavailable",
        message: AI_UNAVAILABLE_MESSAGE,
      };
    }

    const planId = toPlanIdOrNull(auth.story.planId);
    const ipHash = await getClientIpHash();
    const quota = await checkAiQuota({
      storyId: auth.story.id,
      storyStatus: auth.story.status,
      planId,
      feature: "magic_draft",
      ipHash,
    });

    if (!quota.allowed) {
      return {
        status: "quota_exceeded",
        reason: quota.reason,
        message: getQuotaExceededMessage(quota.reason, "magic_draft"),
      };
    }

    let maxNewMoments: number | null = null;
    if (auth.story.status === "PAID" && planId) {
      const plan = getPlan(planId);
      if (plan.maxMoments !== null) {
        const existingCount = await prisma.moment.count({
          where: { storyId: auth.story.id },
        });
        const remainingSlots = plan.maxMoments - existingCount;
        if (remainingSlots <= 0) {
          return {
            status: "error",
            code: "PLAN_LIMIT_EXCEEDED",
            message: `Seu plano permite no máximo ${plan.maxMoments} momentos.`,
          };
        }
        maxNewMoments = remainingSlots;
      }
    }

    const storyContext = await prisma.story.findUnique({
      where: { id: auth.story.id },
      select: {
        recipientNames: true,
        creatorName: true,
      },
    });

    const aiResult = await callAiSafely(() =>
      generateMagicDraft({
        occasion,
        tone,
        recipientNames: storyContext?.recipientNames ?? [],
        creatorName: storyContext?.creatorName ?? null,
        answers: parsedAnswers.answers,
      })
    );

    if (!aiResult.ok) {
      return aiResult.state;
    }

    const momentsToPersist =
      maxNewMoments !== null
        ? aiResult.value.moments.slice(0, maxNewMoments)
        : aiResult.value.moments;

    const lastMoment = await prisma.moment.findFirst({
      where: { storyId: auth.story.id },
      orderBy: { position: "desc" },
      select: { position: true },
    });
    const startPosition = lastMoment ? lastMoment.position + 1 : 0;

    const createdMoments = await prisma.$transaction(async (tx) => {
      await tx.story.update({
        where: { id: auth.story.id },
        data: {
          intro: aiResult.value.intro,
          epilogue: aiResult.value.epilogue,
        },
      });

      const created: GeneratedDraftMoment[] = [];
      for (let idx = 0; idx < momentsToPersist.length; idx += 1) {
        const item = momentsToPersist[idx]!;
        const row = await tx.moment.create({
          data: {
            storyId: auth.story.id,
            position: startPosition + idx,
            title: item.title,
            text: item.text,
            date: item.date ?? null,
            kind: "STANDARD",
          },
          select: {
            id: true,
            title: true,
            text: true,
            date: true,
            position: true,
          },
        });
        created.push(row);
      }

      return created;
    });

    await recordAiUsage({
      storyId: auth.story.id,
      feature: "magic_draft",
      model: aiResult.value.usage.model,
      inputTokens: aiResult.value.usage.inputTokens,
      outputTokens: aiResult.value.usage.outputTokens,
      costUsdMicros: aiResult.value.usage.costUsdMicros,
      ipHash,
    });

    revalidateStoryIfPaid(auth.story);

    return {
      status: "success",
      intro: aiResult.value.intro,
      epilogue: aiResult.value.epilogue,
      moments: createdMoments,
      tone: tone.id,
      remaining: Math.max(0, quota.remaining - 1),
    };
  } catch (error) {
    console.error("Unexpected error in generateMagicDraftAction:", error);
    return {
      status: "error",
      code: "INTERNAL_ERROR",
      message: "Não foi possível gerar o rascunho mágico agora. Tente novamente.",
    };
  }
}

/**
 * Generates a cohesive narrative arc (intro, epilogue, and per-moment transitions)
 * from the story's existing moments (minimum 2), persists them in a transaction,
 * and revalidates cached public story pages when PAID.
 * Compatible with React 19 `useActionState`.
 */
export async function generateNarrativeArcAction(
  _prevState: NarrativeArcActionState,
  formData: FormData
): Promise<NarrativeArcActionState> {
  try {
    const parsed = StoryWithToneFormSchema.safeParse({
      storyId: getFormString(formData, "storyId") ?? "",
      toneId:
        getFormString(formData, "toneId") ?? getFormString(formData, "tone"),
    });

    if (!parsed.success) {
      return {
        status: "error",
        code: "VALIDATION_ERROR",
        message: "Identificador de história inválido.",
      };
    }

    const auth = await authorizeStoryMutation(parsed.data.storyId);
    if (!auth.ok) {
      return {
        status: "error",
        code: auth.code,
        message: auth.error,
      };
    }

    const occasion = getOccasion(auth.story.occasionId);
    if (!occasion) {
      return {
        status: "error",
        code: "NOT_FOUND",
        message: "Ocasião da história não encontrada.",
      };
    }

    const tone = resolveTone(occasion, parsed.data.toneId);
    if (!tone) {
      return {
        status: "error",
        code: "VALIDATION_ERROR",
        message: "Tom de escrita inválido para esta ocasião.",
      };
    }

    if (!isAiConfigured()) {
      return {
        status: "unavailable",
        message: AI_UNAVAILABLE_MESSAGE,
      };
    }

    const ipHash = await getClientIpHash();
    const quota = await checkAiQuota({
      storyId: auth.story.id,
      storyStatus: auth.story.status,
      planId: toPlanIdOrNull(auth.story.planId),
      feature: "arc",
      ipHash,
    });

    if (!quota.allowed) {
      return {
        status: "quota_exceeded",
        reason: quota.reason,
        message: getQuotaExceededMessage(quota.reason, "arc"),
      };
    }

    const fullStory = await prisma.story.findUnique({
      where: { id: auth.story.id },
      select: {
        recipientNames: true,
        creatorName: true,
        dedication: true,
        moments: {
          orderBy: { position: "asc" },
          select: {
            id: true,
            title: true,
            text: true,
            date: true,
          },
        },
      },
    });

    if (!fullStory || fullStory.moments.length < 2) {
      return {
        status: "error",
        code: "INSUFFICIENT_MOMENTS",
        message: "Adicione pelo menos 2 momentos antes de gerar o arco narrativo.",
      };
    }

    const aiResult = await callAiSafely(() =>
      generateNarrativeArc({
        occasion,
        tone,
        recipientNames: fullStory.recipientNames,
        creatorName: fullStory.creatorName,
        dedication: fullStory.dedication,
        moments: fullStory.moments,
      })
    );

    if (!aiResult.ok) {
      return aiResult.state;
    }

    // Strictly filter returned transitions against the story's owned moment IDs
    // so hallucinated IDs from the LLM are safely ignored.
    const ownedMomentIds = new Set(fullStory.moments.map((m) => m.id));
    const seenMomentIds = new Set<string>();
    const validTransitions: Array<{ momentId: string; transition: string }> = [];

    for (const item of aiResult.value.transitions) {
      if (ownedMomentIds.has(item.momentId) && !seenMomentIds.has(item.momentId)) {
        seenMomentIds.add(item.momentId);
        validTransitions.push({
          momentId: item.momentId,
          transition: item.transition,
        });
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.story.update({
        where: { id: auth.story.id },
        data: {
          intro: aiResult.value.intro,
          epilogue: aiResult.value.epilogue,
        },
      });

      for (const item of validTransitions) {
        await tx.moment.update({
          where: { id: item.momentId },
          data: { transition: item.transition },
        });
      }
    });

    await recordAiUsage({
      storyId: auth.story.id,
      feature: "arc",
      model: aiResult.value.usage.model,
      inputTokens: aiResult.value.usage.inputTokens,
      outputTokens: aiResult.value.usage.outputTokens,
      costUsdMicros: aiResult.value.usage.costUsdMicros,
      ipHash,
    });

    revalidateStoryIfPaid(auth.story);

    return {
      status: "success",
      intro: aiResult.value.intro,
      epilogue: aiResult.value.epilogue,
      transitions: validTransitions,
      tone: tone.id,
      remaining: Math.max(0, quota.remaining - 1),
    };
  } catch (error) {
    console.error("Unexpected error in generateNarrativeArcAction:", error);
    return {
      status: "error",
      code: "INTERNAL_ERROR",
      message: "Não foi possível gerar o arco narrativo agora. Tente novamente.",
    };
  }
}

/* ------------------------------------------------------------------ */
/*  Spell-check (Item 43) — free, no AI quota consumed                */
/* ------------------------------------------------------------------ */

export type SpellCheckActionResult =
  | {
      status: "success";
      dedication: string;
      intro: string;
      epilogue: string;
      moments: Array<{ id: string; title: string; text: string }>;
    }
  | { status: "unavailable" }
  | { status: "error"; message: string };

export async function spellCheckStoryAction(
  storyId: string
): Promise<SpellCheckActionResult> {
  try {
    const auth = await authorizeStoryMutation(storyId);
    if (!auth.ok) {
      return { status: "error", message: auth.error };
    }

    if (!isAiConfigured()) {
      return { status: "unavailable" };
    }

    const story = await prisma.story.findUnique({
      where: { id: auth.story.id },
      select: {
        dedication: true,
        intro: true,
        epilogue: true,
        moments: {
          orderBy: { position: "asc" },
          select: { id: true, title: true, text: true },
        },
      },
    });

    if (!story) {
      return { status: "error", message: "História não encontrada." };
    }

    // Collect all texts to spell-check in a flat array
    const entries: Array<{ key: string; text: string }> = [];
    if (story.dedication.trim()) {
      entries.push({ key: "dedication", text: story.dedication });
    }
    if (story.intro?.trim()) {
      entries.push({ key: "intro", text: story.intro });
    }
    if (story.epilogue?.trim()) {
      entries.push({ key: "epilogue", text: story.epilogue });
    }
    for (const m of story.moments) {
      entries.push({ key: `moment_title_${m.id}`, text: m.title });
      if (m.text.trim()) {
        entries.push({ key: `moment_text_${m.id}`, text: m.text });
      }
    }

    if (entries.length === 0) {
      return {
        status: "success",
        dedication: story.dedication,
        intro: story.intro ?? "",
        epilogue: story.epilogue ?? "",
        moments: story.moments,
      };
    }

    const aiResult = await callAiSafely(() =>
      spellCheckTexts(entries.map((e) => e.text))
    );

    if (!aiResult.ok) {
      return { status: "unavailable" };
    }

    const corrected = aiResult.value.texts;
    if (corrected.length !== entries.length) {
      // AI returned wrong count — skip corrections
      return {
        status: "success",
        dedication: story.dedication,
        intro: story.intro ?? "",
        epilogue: story.epilogue ?? "",
        moments: story.moments,
      };
    }

    // Map corrections back
    const correctionMap = new Map<string, string>();
    for (let i = 0; i < entries.length; i++) {
      correctionMap.set(entries[i]!.key, corrected[i]!);
    }

    const newDedication = correctionMap.get("dedication") ?? story.dedication;
    const newIntro = correctionMap.get("intro") ?? story.intro ?? "";
    const newEpilogue = correctionMap.get("epilogue") ?? story.epilogue ?? "";

    // Persist corrections
    await prisma.$transaction(async (tx) => {
      await tx.story.update({
        where: { id: auth.story.id },
        data: {
          dedication: newDedication,
          intro: newIntro || null,
          epilogue: newEpilogue || null,
        },
      });

      for (const m of story.moments) {
        const newTitle =
          correctionMap.get(`moment_title_${m.id}`) ?? m.title;
        const newText =
          correctionMap.get(`moment_text_${m.id}`) ?? m.text;
        if (newTitle !== m.title || newText !== m.text) {
          await tx.moment.update({
            where: { id: m.id },
            data: { title: newTitle, text: newText },
          });
        }
      }
    });

    revalidateStoryIfPaid(auth.story);

    return {
      status: "success",
      dedication: newDedication,
      intro: newIntro,
      epilogue: newEpilogue,
      moments: story.moments.map((m) => ({
        id: m.id,
        title: correctionMap.get(`moment_title_${m.id}`) ?? m.title,
        text: correctionMap.get(`moment_text_${m.id}`) ?? m.text,
      })),
    };
  } catch (error) {
    console.error("Unexpected error in spellCheckStoryAction:", error);
    return {
      status: "error",
      message: "Não foi possível verificar a ortografia.",
    };
  }
}

/* ------------------------------------------------------------------ */
/*  Persist magic draft (called after streaming route completes)       */
/* ------------------------------------------------------------------ */

const PersistDraftInputSchema = z.object({
  intro: z.string().max(2000),
  epilogue: z.string().max(2000),
  moments: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        text: z.string().trim().min(1).max(5000),
        date: z.string().trim().max(100).nullable(),
      })
    )
    .min(1)
    .max(8),
});

export type PersistDraftInput = z.input<typeof PersistDraftInputSchema>;

/**
 * Persists a magic draft (intro, epilogue, moments) that was generated via
 * the streaming `/api/magic-draft` route. Enforces plan moment limits and
 * revalidates cached pages when the story is PAID.
 */
export async function persistMagicDraftAction(
  storyId: string,
  input: PersistDraftInput
): Promise<ActionResult<{ moments: GeneratedDraftMoment[] }>> {
  const parsed = PersistDraftInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Dados do rascunho inválidos.",
    };
  }

  const auth = await authorizeStoryMutation(storyId);
  if (!auth.ok) {
    return auth;
  }

  const { story } = auth;
  const data = parsed.data;

  let momentsToPersist = data.moments;

  if (story.status === "PAID" && story.planId) {
    const plan = getPlan(story.planId as PlanId);
    if (plan.maxMoments !== null) {
      const existingCount = await prisma.moment.count({
        where: { storyId: story.id },
      });
      const remainingSlots = plan.maxMoments - existingCount;
      if (remainingSlots <= 0) {
        await prisma.story.update({
          where: { id: story.id },
          data: { intro: data.intro, epilogue: data.epilogue },
        });
        revalidateStoryIfPaid(story);
        return { ok: true, data: { moments: [] } };
      }
      momentsToPersist = data.moments.slice(0, remainingSlots);
    }
  }

  const lastMoment = await prisma.moment.findFirst({
    where: { storyId: story.id },
    orderBy: { position: "desc" },
    select: { position: true },
  });
  const startPosition = lastMoment ? lastMoment.position + 1 : 0;

  const createdMoments = await prisma.$transaction(async (tx) => {
    await tx.story.update({
      where: { id: story.id },
      data: { intro: data.intro, epilogue: data.epilogue },
    });

    const created: GeneratedDraftMoment[] = [];
    for (let idx = 0; idx < momentsToPersist.length; idx += 1) {
      const item = momentsToPersist[idx]!;
      const row = await tx.moment.create({
        data: {
          storyId: story.id,
          position: startPosition + idx,
          title: item.title,
          text: item.text,
          date: item.date ?? null,
          kind: "STANDARD",
        },
        select: {
          id: true,
          title: true,
          text: true,
          date: true,
          position: true,
        },
      });
      created.push(row);
    }

    return created;
  });

  revalidateStoryIfPaid(story);
  return { ok: true, data: { moments: createdMoments } };
}

// --- 1. Poema ou Carta sob medida ---

export type PoemOrLetterActionState =
  | { status: "idle" }
  | {
      status: "success";
      text: string;
      style: "poem" | "letter";
      tone: string;
      remaining: number;
    }
  | {
      status: "quota_exceeded";
      reason: AiQuotaDenialReason;
      message: string;
    }
  | {
      status: "unavailable";
      message: string;
    }
  | {
      status: "error";
      message: string;
    };

const PoemOrLetterFormSchema = z.object({
  storyId: z.string().trim().min(1),
  style: z.enum(["poem", "letter"]).default("poem"),
  toneId: z.string().trim().min(1).optional(),
  extraNotes: z.string().trim().max(500).optional(),
});

export async function generatePoemOrLetterAction(
  _prevState: PoemOrLetterActionState,
  formData: FormData
): Promise<PoemOrLetterActionState> {
  const parsed = PoemOrLetterFormSchema.safeParse({
    storyId: getFormString(formData, "storyId"),
    style: getFormString(formData, "style") ?? "poem",
    toneId: getFormString(formData, "toneId"),
    extraNotes: getFormString(formData, "extraNotes"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Dados inválidos para gerar o texto.",
    };
  }

  const auth = await authorizeStoryMutation(parsed.data.storyId);
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  if (!isAiConfigured()) {
    return { status: "unavailable", message: AI_UNAVAILABLE_MESSAGE };
  }

  const story = await prisma.story.findUnique({
    where: { id: auth.story.id },
    select: {
      id: true,
      occasionId: true,
      status: true,
      planId: true,
      recipientNames: true,
      creatorName: true,
      dedication: true,
      intro: true,
      moments: {
        orderBy: { position: "asc" },
        select: { title: true, text: true, date: true },
      },
    },
  });

  if (!story) {
    return { status: "error", message: "História não encontrada." };
  }

  const occasion = getOccasion(story.occasionId);
  if (!occasion) {
    return { status: "error", message: "Ocasião da história não encontrada." };
  }

  const ipHash = await getClientIpHash();
  const quota = await checkAiQuota({
    storyId: story.id,
    storyStatus: story.status,
    planId: story.planId as PlanId | null,
    feature: "rewrite",
    ipHash,
  });

  if (!quota.allowed) {
    return {
      status: "quota_exceeded",
      reason: quota.reason,
      message: getQuotaExceededMessage(quota.reason, "rewrite"),
    };
  }

  const tone = resolveTone(occasion, parsed.data.toneId);
  if (!tone) {
    return { status: "error", message: "Tom de narrativa inválido." };
  }

  try {
    const generated = await generatePoemOrLetter({
      occasion,
      tone,
      style: parsed.data.style,
      recipientNames: story.recipientNames,
      creatorName: story.creatorName,
      dedication: story.dedication,
      intro: story.intro,
      moments: story.moments,
      extraNotes: parsed.data.extraNotes,
    });

    await recordAiUsage({
      storyId: story.id,
      feature: "rewrite",
      model: generated.usage.model,
      inputTokens: generated.usage.inputTokens,
      outputTokens: generated.usage.outputTokens,
      costUsdMicros: generated.usage.costUsdMicros,
      ipHash,
    });

    return {
      status: "success",
      text: generated.text,
      style: parsed.data.style,
      tone: tone.id,
      remaining: Math.max(0, quota.remaining - 1),
    };
  } catch (error) {
    if (error instanceof AiUnavailableError) {
      return { status: "unavailable", message: AI_UNAVAILABLE_MESSAGE };
    }
    if (error instanceof AiOutputValidationError) {
      return { status: "error", message: error.message };
    }
    return {
      status: "error",
      message: "Não foi possível gerar o texto agora. Tente novamente.",
    };
  }
}

// --- 2. Foto -> Momento pronto (IA com Visão) ---

export type PhotoToMomentResult =
  | {
      status: "success";
      suggestions: [
        PhotoMomentSuggestion,
        PhotoMomentSuggestion,
        PhotoMomentSuggestion,
      ];
      tone: string;
      remaining: number;
    }
  | {
      status: "quota_exceeded";
      reason: AiQuotaDenialReason;
      message: string;
    }
  | {
      status: "unavailable";
      message: string;
    }
  | {
      status: "error";
      message: string;
    };

export async function generateMomentFromPhotoAction(input: {
  storyId: string;
  mediaId: string;
  toneId?: string;
  hint?: string;
}): Promise<PhotoToMomentResult> {
  const storyId = input.storyId?.trim();
  const mediaId = input.mediaId?.trim();
  if (!storyId || !mediaId) {
    return { status: "error", message: "Foto ou história inválida." };
  }

  const auth = await authorizeStoryMutation(storyId);
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  if (!isAiConfigured()) {
    return { status: "unavailable", message: AI_UNAVAILABLE_MESSAGE };
  }

  const [story, media] = await Promise.all([
    prisma.story.findUnique({
      where: { id: auth.story.id },
      select: {
        id: true,
        occasionId: true,
        status: true,
        planId: true,
        recipientNames: true,
        creatorName: true,
      },
    }),
    prisma.media.findFirst({
      where: {
        id: mediaId,
        storyId: auth.story.id,
        kind: "PHOTO",
      },
      select: { id: true, storageKey: true },
    }),
  ]);

  if (!story) {
    return { status: "error", message: "História não encontrada." };
  }
  if (!media) {
    return { status: "error", message: "Foto não encontrada nesta história." };
  }

  const occasion = getOccasion(story.occasionId);
  if (!occasion) {
    return { status: "error", message: "Ocasião da história não encontrada." };
  }

  const ipHash = await getClientIpHash();
  const quota = await checkAiQuota({
    storyId: story.id,
    storyStatus: story.status,
    planId: story.planId as PlanId | null,
    feature: "rewrite",
    ipHash,
  });

  if (!quota.allowed) {
    return {
      status: "quota_exceeded",
      reason: quota.reason,
      message: getQuotaExceededMessage(quota.reason, "rewrite"),
    };
  }

  const tone = resolveTone(occasion, input.toneId);
  if (!tone) {
    return { status: "error", message: "Tom de narrativa inválido." };
  }

  try {
    const storage = getStorage();
    const signedUrl = await storage.getSignedReadUrl(media.storageKey, 600);

    const generated = await generateMomentFromPhoto({
      occasion,
      tone,
      imageUrl: signedUrl,
      recipientNames: story.recipientNames,
      creatorName: story.creatorName,
      hint: input.hint,
    });

    await recordAiUsage({
      storyId: story.id,
      feature: "rewrite",
      model: generated.usage.model,
      inputTokens: generated.usage.inputTokens,
      outputTokens: generated.usage.outputTokens,
      costUsdMicros: generated.usage.costUsdMicros,
      ipHash,
    });

    return {
      status: "success",
      suggestions: generated.suggestions,
      tone: tone.id,
      remaining: Math.max(0, quota.remaining - 1),
    };
  } catch (error) {
    if (error instanceof AiUnavailableError) {
      return { status: "unavailable", message: AI_UNAVAILABLE_MESSAGE };
    }
    if (error instanceof AiOutputValidationError) {
      return { status: "error", message: error.message };
    }
    return {
      status: "error",
      message:
        "Não foi possível analisar a foto agora. Tente novamente em instantes.",
    };
  }
}

// --- 3. Transformar texto solto em Linha do Tempo ---

export type FreeTextTimelineActionState =
  | { status: "idle" }
  | {
      status: "success";
      moments: GeneratedDraftMoment[];
      tone: string;
      remaining: number;
    }
  | {
      status: "quota_exceeded";
      reason: AiQuotaDenialReason;
      message: string;
    }
  | {
      status: "unavailable";
      message: string;
    }
  | {
      status: "error";
      message: string;
    };

const FreeTextTimelineFormSchema = z.object({
  storyId: z.string().trim().min(1),
  freeText: z
    .string()
    .trim()
    .min(20, "Escreva pelo menos 20 caracteres contando um pouco da história.")
    .max(6000, "O texto pode ter no máximo 6.000 caracteres."),
  toneId: z.string().trim().min(1).optional(),
});

export async function generateTimelineFromFreeTextAction(
  _prevState: FreeTextTimelineActionState,
  formData: FormData
): Promise<FreeTextTimelineActionState> {
  const parsed = FreeTextTimelineFormSchema.safeParse({
    storyId: getFormString(formData, "storyId"),
    freeText: getFormString(formData, "freeText") ?? "",
    toneId: getFormString(formData, "toneId"),
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    return {
      status: "error",
      message: firstIssue || "Informe um texto para gerar a linha do tempo.",
    };
  }

  const auth = await authorizeStoryMutation(parsed.data.storyId);
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  if (!isAiConfigured()) {
    return { status: "unavailable", message: AI_UNAVAILABLE_MESSAGE };
  }

  const story = await prisma.story.findUnique({
    where: { id: auth.story.id },
    select: {
      id: true,
      shortCode: true,
      occasionId: true,
      status: true,
      planId: true,
      recipientNames: true,
      creatorName: true,
    },
  });

  if (!story) {
    return { status: "error", message: "História não encontrada." };
  }

  const occasion = getOccasion(story.occasionId);
  if (!occasion) {
    return { status: "error", message: "Ocasião da história não encontrada." };
  }

  const ipHash = await getClientIpHash();
  const quota = await checkAiQuota({
    storyId: story.id,
    storyStatus: story.status,
    planId: story.planId as PlanId | null,
    feature: "magic_draft",
    ipHash,
  });

  if (!quota.allowed) {
    return {
      status: "quota_exceeded",
      reason: quota.reason,
      message: getQuotaExceededMessage(quota.reason, "magic_draft"),
    };
  }

  const tone = resolveTone(occasion, parsed.data.toneId);
  if (!tone) {
    return { status: "error", message: "Tom de narrativa inválido." };
  }

  try {
    const generated = await generateTimelineFromFreeText({
      occasion,
      tone,
      recipientNames: story.recipientNames,
      creatorName: story.creatorName,
      freeText: parsed.data.freeText,
    });

    let momentsToPersist = generated.moments;
    if (story.status === "PAID" && story.planId) {
      const plan = getPlan(story.planId as PlanId);
      if (plan.maxMoments !== null) {
        const existingCount = await prisma.moment.count({
          where: { storyId: story.id },
        });
        const remainingSlots = Math.max(0, plan.maxMoments - existingCount);
        momentsToPersist = generated.moments.slice(0, remainingSlots);
      }
    }

    const lastMoment = await prisma.moment.findFirst({
      where: { storyId: story.id },
      orderBy: { position: "desc" },
      select: { position: true },
    });
    const startPosition = lastMoment ? lastMoment.position + 1 : 0;

    const createdMoments = await prisma.$transaction(async (tx) => {
      const created: GeneratedDraftMoment[] = [];
      for (let idx = 0; idx < momentsToPersist.length; idx += 1) {
        const item = momentsToPersist[idx]!;
        const row = await tx.moment.create({
          data: {
            storyId: story.id,
            position: startPosition + idx,
            title: item.title,
            text: item.text,
            date: item.date ?? null,
            kind: "STANDARD",
          },
          select: {
            id: true,
            title: true,
            text: true,
            date: true,
            position: true,
          },
        });
        created.push(row);
      }
      return created;
    });

    await recordAiUsage({
      storyId: story.id,
      feature: "magic_draft",
      model: generated.usage.model,
      inputTokens: generated.usage.inputTokens,
      outputTokens: generated.usage.outputTokens,
      costUsdMicros: generated.usage.costUsdMicros,
      ipHash,
    });

    revalidateStoryIfPaid(story);

    return {
      status: "success",
      moments: createdMoments,
      tone: tone.id,
      remaining: Math.max(0, quota.remaining - 1),
    };
  } catch (error) {
    if (error instanceof AiUnavailableError) {
      return { status: "unavailable", message: AI_UNAVAILABLE_MESSAGE };
    }
    if (error instanceof AiOutputValidationError) {
      return { status: "error", message: error.message };
    }
    return {
      status: "error",
      message:
        "Não foi possível organizar a linha do tempo agora. Tente novamente.",
    };
  }
}
