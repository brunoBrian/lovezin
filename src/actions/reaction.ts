"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ReactionEmail } from "@/lib/email/reaction-email";
import { sendEmail } from "@/lib/email/resend";
import { getPinCookieName, verifyPinUnlockToken } from "@/lib/pin";
import { PLANS, type PlanId } from "@/lib/plans";
import { DRAFT_SESSION_COOKIE, verifyDraftToken } from "@/lib/session";
import {
  getStorage,
  normalizeMimeType,
  UploadValidationError,
  validateUploadParams,
  type UploadUrlResult,
} from "@/lib/storage";
import type { ActionErrorCode, ActionResult } from "./_shared";

export interface ReactionFormState {
  status: "idle" | "error" | "success";
  message: string;
  reactionId?: string;
}

const MAX_REACTION_TEXT_LENGTH = 2000;
const MAX_REACTION_AUDIO_DURATION_SEC = 120;
const MAX_REACTIONS_PER_STORY = 20;
const EMAIL_TEXT_PREVIEW_MAX = 240;

interface EligibleReactionStory {
  id: string;
  shortCode: string;
  creatorEmail: string | null;
  recipientNames: string[];
}

type StoryEligibilityResult =
  | { ok: true; story: EligibleReactionStory }
  | { ok: false; code: ActionErrorCode; error: string };

function getAppUrl(): string {
  const raw = process.env.APP_URL?.trim() || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

function isPlanId(value: string | null | undefined): value is PlanId {
  return typeof value === "string" && value in PLANS;
}

async function resolveReactionEligibleStory(
  rawShortCode: string
): Promise<StoryEligibilityResult> {
  const shortCode = rawShortCode.trim();
  if (!shortCode) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "História inválida.",
    };
  }

  const story = await prisma.story.findUnique({
    where: { shortCode },
    select: {
      id: true,
      shortCode: true,
      status: true,
      planId: true,
      openAt: true,
      surprisePinHash: true,
      creatorEmail: true,
      recipientNames: true,
    },
  });

  if (!story || story.status !== "PAID") {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "História não encontrada ou ainda não publicada.",
    };
  }

  const plan = isPlanId(story.planId) ? PLANS[story.planId] : null;
  if (!plan?.allowReaction) {
    return {
      ok: false,
      code: "FORBIDDEN",
      error: "Reações privadas estão disponíveis apenas no plano Inesquecível.",
    };
  }

  const nowMs = Date.now();
  if (story.openAt && story.openAt.getTime() > nowMs) {
    return {
      ok: false,
      code: "FORBIDDEN",
      error: "Esta história ainda não foi aberta.",
    };
  }

  if (story.surprisePinHash) {
    const cookieStore = await cookies();
    const pinToken = cookieStore.get(getPinCookieName(story.shortCode))?.value;
    if (!verifyPinUnlockToken(pinToken, story.id, nowMs)) {
      return {
        ok: false,
        code: "UNAUTHORIZED",
        error: "Desbloqueie a história com o PIN antes de enviar uma reação.",
      };
    }
  }

  return {
    ok: true,
    story: {
      id: story.id,
      shortCode: story.shortCode,
      creatorEmail: story.creatorEmail,
      recipientNames: story.recipientNames,
    },
  };
}

const AudioUploadInputSchema = z.object({
  mimeType: z.string().trim().min(1),
  sizeBytes: z.number().int().positive(),
});

/**
 * Issues a presigned upload URL for a recipient audio reaction on an unlocked
 * PAID story whose plan allows reactions (`inesquecivel`).
 */
export async function requestReactionAudioUploadUrlAction(
  shortCode: string,
  input: { mimeType: string; sizeBytes: number }
): Promise<ActionResult<UploadUrlResult>> {
  const parsed = AudioUploadInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Parâmetros de áudio inválidos.",
    };
  }

  const eligibility = await resolveReactionEligibleStory(shortCode);
  if (!eligibility.ok) {
    return eligibility;
  }

  const { story } = eligibility;
  const uploadParams = {
    storyId: story.id,
    kind: "AUDIO" as const,
    mimeType: parsed.data.mimeType,
    sizeBytes: parsed.data.sizeBytes,
  };

  try {
    validateUploadParams(uploadParams);
    const result = await getStorage().createUploadUrl(uploadParams);
    return { ok: true, data: result };
  } catch (err) {
    if (err instanceof UploadValidationError) {
      return {
        ok: false,
        code: "VALIDATION_ERROR",
        error: err.message,
      };
    }
    throw err;
  }
}

function getFormString(formData: FormData, key: string): string {
  const raw = formData.get(key);
  return typeof raw === "string" ? raw : "";
}

function isSafeStoryStorageKey(storageKey: string, storyId: string): boolean {
  if (!storageKey || storageKey.includes("..")) {
    return false;
  }
  const prefix = `stories/${storyId}/audio/`;
  return storageKey.startsWith(prefix) && storageKey.length > prefix.length;
}

async function notifyCreatorOfReaction(params: {
  story: EligibleReactionStory;
  kind: "TEXT" | "AUDIO";
  text?: string;
}): Promise<void> {
  const creatorEmail = params.story.creatorEmail?.trim();
  if (!creatorEmail) {
    return;
  }

  const names = params.story.recipientNames.map((n) => n.trim()).filter(Boolean);
  const storyLabel = names.length > 0 ? names.join(" & ") : undefined;
  const editUrl = `${getAppUrl()}/editar/${params.story.id}`;
  const subject = storyLabel
    ? `💌 ${storyLabel} — você recebeu uma reação privada!`
    : "💌 Você recebeu uma reação privada no Recordarme!";

  const textPreview =
    params.kind === "TEXT" && params.text
      ? params.text.length > EMAIL_TEXT_PREVIEW_MAX
        ? `${params.text.slice(0, EMAIL_TEXT_PREVIEW_MAX).trimEnd()}…`
        : params.text
      : undefined;

  try {
    await sendEmail({
      to: creatorEmail,
      subject,
      react: ReactionEmail({
        editUrl,
        storyLabel,
        kind: params.kind,
        textPreview,
      }),
    });
  } catch (err) {
    console.error("Failed to send private reaction notification email", err);
  }
}

/**
 * Saves a strictly private recipient reaction (text or audio) for the story
 * creator and notifies the creator by email. Compatible with React 19
 * `useActionState`.
 */
export async function submitReactionAction(
  _prevState: ReactionFormState,
  formData: FormData
): Promise<ReactionFormState> {
  const lgpdConsent = getFormString(formData, "lgpdConsent").trim();
  if (lgpdConsent !== "true") {
    return {
      status: "error",
      message:
        "É necessário concordar com o consentimento de privacidade (LGPD) antes de enviar sua reação.",
    };
  }

  const shortCode = getFormString(formData, "shortCode");
  const eligibility = await resolveReactionEligibleStory(shortCode);
  if (!eligibility.ok) {
    return {
      status: "error",
      message: eligibility.error,
    };
  }

  const { story } = eligibility;

  const reactionCount = await prisma.reaction.count({
    where: { storyId: story.id },
  });
  if (reactionCount >= MAX_REACTIONS_PER_STORY) {
    return {
      status: "error",
      message: `Esta história já recebeu o máximo de ${MAX_REACTIONS_PER_STORY} reações.`,
    };
  }

  const kind = getFormString(formData, "kind").trim().toUpperCase();

  if (kind === "TEXT") {
    const text = getFormString(formData, "text").trim();
    if (!text) {
      return {
        status: "error",
        message: "Escreva uma mensagem antes de enviar sua reação.",
      };
    }
    if (text.length > MAX_REACTION_TEXT_LENGTH) {
      return {
        status: "error",
        message: `A mensagem pode ter no máximo ${MAX_REACTION_TEXT_LENGTH} caracteres.`,
      };
    }

    const created = await prisma.reaction.create({
      data: {
        storyId: story.id,
        kind: "TEXT",
        text,
      },
      select: { id: true },
    });

    await notifyCreatorOfReaction({ story, kind: "TEXT", text });

    return {
      status: "success",
      message: "Sua reação foi enviada em sigilo para quem criou a história.",
      reactionId: created.id,
    };
  }

  if (kind === "AUDIO") {
    const storageKey = getFormString(formData, "storageKey").trim();
    const mimeType = getFormString(formData, "mimeType").trim();
    const rawSizeBytes = getFormString(formData, "sizeBytes").trim();
    const rawDurationSec = getFormString(formData, "durationSec").trim();

    if (!isSafeStoryStorageKey(storageKey, story.id)) {
      return {
        status: "error",
        message: "Arquivo de áudio inválido para esta história.",
      };
    }

    const sizeBytes = Number(rawSizeBytes);
    if (!Number.isInteger(sizeBytes) || sizeBytes <= 0) {
      return {
        status: "error",
        message: "Tamanho do arquivo de áudio inválido.",
      };
    }

    let durationSec: number | null = null;
    if (rawDurationSec !== "") {
      const parsedDuration = Number(rawDurationSec);
      if (
        !Number.isFinite(parsedDuration) ||
        parsedDuration <= 0 ||
        parsedDuration > MAX_REACTION_AUDIO_DURATION_SEC
      ) {
        return {
          status: "error",
          message: `O áudio de reação deve ter no máximo ${MAX_REACTION_AUDIO_DURATION_SEC} segundos (2 minutos).`,
        };
      }
      durationSec = Math.round(parsedDuration);
    }

    try {
      validateUploadParams({
        storyId: story.id,
        kind: "AUDIO",
        mimeType,
        sizeBytes,
      });
    } catch (err) {
      if (err instanceof UploadValidationError) {
        return {
          status: "error",
          message: err.message,
        };
      }
      throw err;
    }

    const normalizedMime = normalizeMimeType(mimeType);
    const created = await prisma.$transaction(async (tx) => {
      const existingMedia = await tx.media.findFirst({
        where: { storageKey },
        select: { id: true },
      });
      if (existingMedia) {
        return null;
      }

      const media = await tx.media.create({
        data: {
          storyId: story.id,
          kind: "AUDIO",
          role: "REACTION",
          storageKey,
          mimeType: normalizedMime,
          sizeBytes,
          durationSec,
        },
        select: { id: true },
      });

      return tx.reaction.create({
        data: {
          storyId: story.id,
          kind: "AUDIO",
          mediaId: media.id,
        },
        select: { id: true },
      });
    });

    if (!created) {
      return {
        status: "error",
        message: "Este arquivo de áudio já está associado a outra mídia.",
      };
    }

    await notifyCreatorOfReaction({ story, kind: "AUDIO" });

    return {
      status: "success",
      message: "Seu áudio de reação foi enviado em sigilo para quem criou a história.",
      reactionId: created.id,
    };
  }

  return {
    status: "error",
    message: "Tipo de reação inválido.",
  };
}

/**
 * Deletes a private reaction (and its associated audio Media + storage object)
 * owned by the authenticated creator of `storyId`. Allowed even if `editUntil`
 * has expired so creators can always moderate or erase reactions (LGPD).
 */
export async function deleteReactionAction(
  storyId: string,
  reactionId: string
): Promise<ActionResult<void>> {
  const trimmedStoryId = storyId.trim();
  const trimmedReactionId = reactionId.trim();

  if (!trimmedStoryId || !trimmedReactionId) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Identificador de reação inválido.",
    };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(DRAFT_SESSION_COOKIE)?.value;
  const sessionStoryId = token ? verifyDraftToken(token) : null;

  if (!sessionStoryId || sessionStoryId !== trimmedStoryId) {
    return {
      ok: false,
      code: "UNAUTHORIZED",
      error: "Sessão inválida ou sem permissão para gerenciar estas reações.",
    };
  }

  const reaction = await prisma.reaction.findFirst({
    where: { id: trimmedReactionId, storyId: trimmedStoryId },
    select: {
      id: true,
      media: {
        select: {
          id: true,
          storageKey: true,
        },
      },
    },
  });

  if (!reaction) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "Reação não encontrada.",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.reaction.delete({ where: { id: reaction.id } });
    if (reaction.media) {
      await tx.media.delete({ where: { id: reaction.media.id } });
    }
  });

  if (reaction.media) {
    await getStorage()
      .delete(reaction.media.storageKey)
      .catch(() => undefined);
  }

  revalidatePath(`/editar/${trimmedStoryId}`);
  return { ok: true, data: undefined };
}
