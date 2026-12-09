"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  AiOutputValidationError,
  generateMomentRewrites,
} from "@/lib/ai/narrator";
import {
  AiUnavailableError,
  isAiConfigured,
  type AiQuotaDenialReason,
} from "@/lib/ai/provider";
import { checkAiQuota, hashIp, recordAiUsage } from "@/lib/ai/quota";
import {
  isTranscriptionConfigured,
  transcribeAudio,
} from "@/lib/ai/transcribe";
import { PLANS, type PlanId } from "@/lib/plans";
import { getStorage } from "@/lib/storage";
import { getOccasion, type OccasionConfig, type Tone } from "@/occasions";
import {
  authorizeStoryMutation,
  revalidateStoryIfPaid,
  type ActionErrorCode,
} from "./_shared";

export type TellByAudioErrorCode =
  | ActionErrorCode
  | "LGPD_CONSENT_REQUIRED"
  | "AI_OUTPUT_INVALID";

export type TellByAudioActionState =
  | { status: "idle" }
  | {
      status: "success";
      transcript: string;
      versions: [string, string, string];
      audioMediaId: string;
      tone: string;
      remaining: number;
    }
  | {
      status: "quota_exceeded";
      reason: AiQuotaDenialReason;
      audioMediaId: string;
      message: string;
    }
  | {
      status: "unavailable";
      audioMediaId: string;
      transcript?: string;
      message: string;
    }
  | {
      status: "error";
      code?: TellByAudioErrorCode;
      audioMediaId?: string;
      message: string;
    };

const TRANSCRIPTION_UNAVAILABLE_MESSAGE =
  "A transcrição automática está indisponível no momento. Seu áudio foi mantido salvo na história e você pode continuar escrevendo manualmente.";

const AI_POLISH_UNAVAILABLE_MESSAGE =
  "Transcrevemos seu áudio, mas a lapidação com IA está indisponível no momento. Seu áudio e a transcrição foram mantidos salvos na história.";

const TellByAudioFormSchema = z.object({
  storyId: z.string().trim().min(1),
  audioMediaId: z.string().trim().min(1),
  toneId: z.string().trim().min(1).optional(),
  lgpdConsent: z.string().trim().optional(),
});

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

function toPlanIdOrNull(planId: string | null): PlanId | null {
  if (planId && planId in PLANS) {
    return planId as PlanId;
  }
  return null;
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

function getQuotaExceededMessage(reason: AiQuotaDenialReason): string {
  switch (reason) {
    case "DRAFT_LIMIT":
      return "Você atingiu o limite gratuito de lapidações neste rascunho. Escolha o plano Inesquecível para continuar usando o Conte por Áudio.";
    case "IP_DAILY_LIMIT":
      return "Você atingiu o limite diário gratuito de uso da IA neste dispositivo. Seu áudio continua salvo na história.";
    case "PLAN_LIMIT":
      return "Este recurso ou limite de IA não está disponível no seu plano atual. Faça upgrade para o plano Inesquecível.";
    case "GLOBAL_BUDGET":
      return "A IA atingiu o limite diário de uso no momento. Seu áudio continua salvo na história e você pode escrever manualmente.";
  }
}

/**
 * Transcribes a previously uploaded NARRATION audio via Whisper, persists `Media.transcript`,
 * polishes the transcript into 3 narrative versions with `generateMomentRewrites`, and records `AiUsage`.
 *
 * When transcription or AI is unavailable, returns `{ status: "unavailable", audioMediaId, message }`
 * without deleting or modifying the saved audio Media so the creator keeps their voice recording attached.
 */
export async function tellByAudioAction(
  _prevState: TellByAudioActionState,
  formData: FormData
): Promise<TellByAudioActionState> {
  try {
    const parsed = TellByAudioFormSchema.safeParse({
      storyId: getFormString(formData, "storyId") ?? "",
      audioMediaId: getFormString(formData, "audioMediaId") ?? "",
      toneId:
        getFormString(formData, "toneId") ?? getFormString(formData, "tone"),
      lgpdConsent: getFormString(formData, "lgpdConsent"),
    });

    if (!parsed.success) {
      return {
        status: "error",
        code: "VALIDATION_ERROR",
        message: "Grave ou envie um áudio antes de transcrever.",
      };
    }

    const { storyId, audioMediaId, toneId, lgpdConsent } = parsed.data;

    if (lgpdConsent !== "true") {
      return {
        status: "error",
        code: "LGPD_CONSENT_REQUIRED",
        audioMediaId,
        message:
          "É necessário autorizar o processamento do seu áudio (LGPD) antes de transcrever.",
      };
    }

    const auth = await authorizeStoryMutation(storyId);
    if (!auth.ok) {
      return {
        status: "error",
        code: auth.code,
        audioMediaId,
        message: auth.error,
      };
    }

    const planId = toPlanIdOrNull(auth.story.planId);
    if (
      auth.story.status === "PAID" &&
      (!planId || !PLANS[planId].allowTellByAudio)
    ) {
      return {
        status: "error",
        code: "PLAN_LIMIT_EXCEEDED",
        audioMediaId,
        message: "O recurso Conte por Áudio exige o plano Inesquecível.",
      };
    }

    const media = await prisma.media.findFirst({
      where: {
        id: audioMediaId,
        storyId: auth.story.id,
      },
      select: {
        id: true,
        kind: true,
        role: true,
        storageKey: true,
        mimeType: true,
        durationSec: true,
      },
    });

    if (!media || media.kind !== "AUDIO" || media.role !== "NARRATION") {
      return {
        status: "error",
        code: "NOT_FOUND",
        audioMediaId,
        message: "Áudio da narração não encontrado nesta história.",
      };
    }

    const occasion = getOccasion(auth.story.occasionId);
    if (!occasion) {
      return {
        status: "error",
        code: "NOT_FOUND",
        audioMediaId,
        message: "Ocasião da história não encontrada.",
      };
    }

    const tone = resolveTone(occasion, toneId);
    if (!tone) {
      return {
        status: "error",
        code: "VALIDATION_ERROR",
        audioMediaId,
        message: "Tom de escrita inválido para esta ocasião.",
      };
    }

    if (!isTranscriptionConfigured()) {
      return {
        status: "unavailable",
        audioMediaId,
        message: TRANSCRIPTION_UNAVAILABLE_MESSAGE,
      };
    }

    const ipHash = await getClientIpHash();
    const quota = await checkAiQuota({
      storyId: auth.story.id,
      storyStatus: auth.story.status,
      planId,
      feature: "rewrite",
      ipHash,
    });

    if (!quota.allowed) {
      return {
        status: "quota_exceeded",
        reason: quota.reason,
        audioMediaId,
        message: getQuotaExceededMessage(quota.reason),
      };
    }

    let audioBuffer: Buffer;
    try {
      const signedUrl = await getStorage().getSignedReadUrl(
        media.storageKey,
        300
      );
      const downloadResponse = await fetch(signedUrl);
      if (!downloadResponse.ok) {
        return {
          status: "unavailable",
          audioMediaId,
          message: TRANSCRIPTION_UNAVAILABLE_MESSAGE,
        };
      }
      audioBuffer = Buffer.from(await downloadResponse.arrayBuffer());
    } catch (error) {
      console.error("Failed to download narration audio:", error);
      return {
        status: "unavailable",
        audioMediaId,
        message: TRANSCRIPTION_UNAVAILABLE_MESSAGE,
      };
    }

    let transcription: Awaited<ReturnType<typeof transcribeAudio>>;
    try {
      transcription = await transcribeAudio({
        audioBuffer,
        mimeType: media.mimeType,
        durationSec: media.durationSec,
        language: "pt",
      });
    } catch (error) {
      if (!(error instanceof AiUnavailableError)) {
        console.error("Whisper transcription failed:", error);
      }
      return {
        status: "unavailable",
        audioMediaId,
        message: TRANSCRIPTION_UNAVAILABLE_MESSAGE,
      };
    }

    await prisma.media.update({
      where: { id: media.id },
      data: { transcript: transcription.transcript },
    });

    if (!isAiConfigured()) {
      await recordAiUsage({
        storyId: auth.story.id,
        feature: "rewrite",
        model: transcription.model,
        inputTokens: 0,
        outputTokens: 0,
        costUsdMicros: transcription.costUsdMicros,
        ipHash,
      });

      revalidateStoryIfPaid(auth.story);

      return {
        status: "unavailable",
        audioMediaId,
        transcript: transcription.transcript,
        message: AI_POLISH_UNAVAILABLE_MESSAGE,
      };
    }

    const storyContext = await prisma.story.findUnique({
      where: { id: auth.story.id },
      select: {
        recipientNames: true,
        creatorName: true,
      },
    });

    try {
      const rewriteResult = await generateMomentRewrites({
        occasion,
        tone,
        text: transcription.transcript,
        title: "História contada por áudio",
        recipientNames: storyContext?.recipientNames ?? [],
        creatorName: storyContext?.creatorName ?? null,
      });

      await recordAiUsage({
        storyId: auth.story.id,
        feature: "rewrite",
        model: rewriteResult.usage.model,
        inputTokens: rewriteResult.usage.inputTokens,
        outputTokens: rewriteResult.usage.outputTokens,
        costUsdMicros:
          transcription.costUsdMicros + rewriteResult.usage.costUsdMicros,
        ipHash,
      });

      revalidateStoryIfPaid(auth.story);

      return {
        status: "success",
        transcript: transcription.transcript,
        versions: rewriteResult.versions,
        audioMediaId,
        tone: tone.id,
        remaining: Math.max(0, quota.remaining - 1),
      };
    } catch (error) {
      await recordAiUsage({
        storyId: auth.story.id,
        feature: "rewrite",
        model: transcription.model,
        inputTokens: 0,
        outputTokens: 0,
        costUsdMicros: transcription.costUsdMicros,
        ipHash,
      });

      if (error instanceof AiOutputValidationError) {
        return {
          status: "error",
          code: "AI_OUTPUT_INVALID",
          audioMediaId,
          message: error.message,
        };
      }

      console.error("AI rewrite after transcription failed:", error);
      return {
        status: "unavailable",
        audioMediaId,
        transcript: transcription.transcript,
        message: AI_POLISH_UNAVAILABLE_MESSAGE,
      };
    }
  } catch (error) {
    console.error("Unexpected error in tellByAudioAction:", error);
    return {
      status: "error",
      code: "INTERNAL_ERROR",
      message:
        "Não foi possível processar o áudio agora. Seu áudio continua salvo e você pode tentar novamente.",
    };
  }
}
