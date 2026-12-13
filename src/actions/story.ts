"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import {
  CONSENT_COOKIE_NAME,
  parseConsentValue,
} from "@/lib/analytics/consent";
import { prisma } from "@/lib/db";
import { hashStoryPin, PIN_REGEX } from "@/lib/pin";
import { getPlan, type PlanId } from "@/lib/plans";
import {
  DRAFT_SESSION_COOKIE,
  getDraftSessionCookieOptions,
  signDraftToken,
  verifyDraftToken,
} from "@/lib/session";
import {
  ALLOWED_AUDIO_MIMES,
  ALLOWED_PHOTO_MIMES,
  ALLOWED_VIDEO_MIMES,
  UploadValidationError,
  getStorage,
  normalizeMimeType,
  validateUploadParams,
  type UploadMediaKind,
  type UploadUrlResult,
} from "@/lib/storage";
import { getOccasion, ThemeIdSchema } from "@/occasions";
import { BACKGROUND_ANIMATIONS } from "@/themes";
import { parseYoutubeVideoId } from "@/lib/youtube";
import { PLAN_COUNTED_PHOTO_WHERE } from "@/lib/story-photos";
import {
  authorizeStoryMutation,
  revalidateStoryIfPaid,
  type ActionResult,
} from "./_shared";

const SHORT_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const SHORT_CODE_LENGTH = 8;
const MAX_SHORT_CODE_ATTEMPTS = 5;

function generateShortCode(): string {
  const bytes = randomBytes(SHORT_CODE_LENGTH);
  let code = "";
  for (let i = 0; i < SHORT_CODE_LENGTH; i++) {
    code += SHORT_CODE_ALPHABET[bytes[i]! % SHORT_CODE_ALPHABET.length];
  }
  return code;
}

function isUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === "P2002"
  );
}

const OccasionIdInputSchema = z.string().trim().min(1);

const NullableDateSchema = z
  .union([z.date(), z.string().datetime({ offset: true }), z.string().min(1)])
  .transform((val) => (val instanceof Date ? val : new Date(val)))
  .refine((date) => !Number.isNaN(date.getTime()), "Data inválida")
  .nullable();

const ScheduledOpenAtSchema = z
  .union([
    z.date(),
    z.string().datetime({ offset: true }),
    z.string().min(1),
    z.literal(""),
    z.null(),
  ])
  .transform((val) => {
    if (val === null || val === "") {
      return null;
    }
    return val instanceof Date ? val : new Date(val);
  })
  .refine(
    (date) => date === null || !Number.isNaN(date.getTime()),
    "Data de abertura inválida"
  )
  .refine(
    (date) => date === null || date.getTime() > Date.now(),
    "A data de abertura deve estar no futuro"
  );

const HttpUrlSchema = z
  .string()
  .trim()
  .url()
  .max(500)
  .refine((val) => {
    try {
      const { protocol } = new URL(val);
      return protocol === "https:" || protocol === "http:";
    } catch {
      return false;
    }
  }, "URL deve usar protocolo http ou https");

const YoutubeUrlSchema = HttpUrlSchema.refine(
  (val) => parseYoutubeVideoId(val) !== null,
  "Informe um link válido do YouTube"
);

const UpdateStoryPatchSchema = z
  .object({
    themeId: ThemeIdSchema.optional(),
    backgroundAnimation: z.enum(BACKGROUND_ANIMATIONS).nullable().optional(),
    recipientNames: z
      .array(z.string().trim().min(1).max(100))
      .max(10)
      .optional(),
    creatorName: z.string().trim().max(100).nullable().optional(),
    dedication: z.string().max(5000).optional(),
    intro: z.string().max(2000).nullable().optional(),
    epilogue: z.string().max(2000).nullable().optional(),
    counterStartAt: NullableDateSchema.optional(),
    musicUrl: z
      .union([YoutubeUrlSchema, z.literal(""), z.null()])
      .transform((val) => (val === "" ? null : val))
      .optional(),
    openAt: ScheduledOpenAtSchema.optional(),
    surprisePin: z
      .union([
        z
          .string()
          .trim()
          .regex(PIN_REGEX, "O PIN deve conter de 4 a 6 dígitos numéricos"),
        z.literal(""),
        z.null(),
      ])
      .transform((val) => (val === "" ? null : val))
      .optional(),
    creatorEmail: z
      .union([z.string().trim().email().max(254), z.literal(""), z.null()])
      .transform((val) => (val === "" || val === null ? null : val.toLowerCase()))
      .optional(),
    marketingConsent: z.boolean().optional(),
  })
  .strict();

export type UpdateStoryPatch = z.input<typeof UpdateStoryPatchSchema>;

const MediaRoleSchema = z.enum(["GALLERY", "GALLERY_VIDEO", "MOMENT", "NARRATION", "REACTION"]);
const MediaKindSchema = z.enum(["PHOTO", "AUDIO", "VIDEO"]);

export type MediaRole = z.infer<typeof MediaRoleSchema>;

const RequestUploadUrlInputSchema = z
  .object({
    mimeType: z.string().trim().min(1).max(128),
    sizeBytes: z.number().int().positive(),
    role: MediaRoleSchema,
    momentId: z.string().trim().min(1).optional(),
  })
  .strict();

const MAX_AUDIO_DURATION_SEC = 120;
const MAX_VIDEO_DURATION_SEC = 30;
const MAX_GALLERY_VIDEO_DURATION_SEC = 60;

const RegisterMediaInputSchema = z
  .object({
    storageKey: z.string().trim().min(1).max(512),
    kind: MediaKindSchema,
    mimeType: z.string().trim().min(1).max(128),
    sizeBytes: z.number().int().positive(),
    role: MediaRoleSchema,
    momentId: z.string().trim().min(1).nullable().optional(),
    width: z.number().int().positive().nullable().optional(),
    height: z.number().int().positive().nullable().optional(),
    durationSec: z.number().int().positive().nullable().optional(),
    transcript: z.string().max(10_000).nullable().optional(),
  })
  .strict();

export type RegisterMediaInput = z.input<typeof RegisterMediaInputSchema>;

function inferMediaKindFromMime(mimeType: string): UploadMediaKind | null {
  const normalized = normalizeMimeType(mimeType);
  if ((ALLOWED_PHOTO_MIMES as readonly string[]).includes(normalized)) {
    return "PHOTO";
  }
  if ((ALLOWED_AUDIO_MIMES as readonly string[]).includes(normalized)) {
    return "AUDIO";
  }
  if ((ALLOWED_VIDEO_MIMES as readonly string[]).includes(normalized)) {
    return "VIDEO";
  }
  return null;
}

async function validateMediaRoleAndPlan(params: {
  story: { id: string; status: string; planId: string | null };
  kind: UploadMediaKind;
  role: MediaRole;
}): Promise<ActionResult<never> | null> {
  const { story, kind, role } = params;

  if (role === "GALLERY" && kind !== "PHOTO") {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "A galeria aceita apenas fotos.",
    };
  }

  if (role === "GALLERY_VIDEO" && kind !== "VIDEO") {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "O vídeo da galeria aceita apenas arquivos de vídeo.",
    };
  }

  if (role === "NARRATION" && kind !== "AUDIO") {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "A narração aceita apenas arquivos de áudio.",
    };
  }

  if (story.status !== "PAID" || !story.planId) {
    return null;
  }

  const plan = getPlan(story.planId as PlanId);

  if (kind === "PHOTO") {
    const currentPhotos = await prisma.media.count({
      where: { storyId: story.id, ...PLAN_COUNTED_PHOTO_WHERE },
    });
    if (currentPhotos >= plan.maxPhotos) {
      return {
        ok: false,
        code: "PLAN_LIMIT_EXCEEDED",
        error: `Seu plano permite no máximo ${plan.maxPhotos} fotos.`,
      };
    }
    return null;
  }

  // AUDIO or VIDEO capability enforcement across all roles
  if (role === "NARRATION") {
    if (!plan.allowTellByAudio) {
      return {
        ok: false,
        code: "PLAN_LIMIT_EXCEEDED",
        error: "Narração por áudio exige o plano Inesquecível.",
      };
    }
    return null;
  }

  if (role === "REACTION") {
    if (kind !== "AUDIO" || !plan.allowReaction) {
      return {
        ok: false,
        code: "PLAN_LIMIT_EXCEEDED",
        error: "Reações em áudio exigem o plano Inesquecível.",
      };
    }
    return null;
  }

  // Gallery video is available on all paid plans (1 video, up to 60s)
  if (role === "GALLERY_VIDEO") {
    return null;
  }

  if (!plan.allowAudioOrVideoMoments) {
    return {
      ok: false,
      code: "PLAN_LIMIT_EXCEEDED",
      error: "Momentos em áudio ou vídeo exigem o plano Inesquecível.",
    };
  }

  return null;
}

/**
 * Creates a new draft story for the given occasion or returns the existing
 * draft tied to the caller's signed session cookie.
 */
export async function createOrGetDraftAction(
  occasionId: string
): Promise<ActionResult<{ storyId: string; shortCode: string }>> {
  const parsedOccasionId = OccasionIdInputSchema.safeParse(occasionId);
  if (!parsedOccasionId.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Ocasião inválida.",
    };
  }

  const occasion = getOccasion(parsedOccasionId.data);
  if (!occasion) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Ocasião não encontrada.",
    };
  }

  const store = await cookies();
  const existingToken = store.get(DRAFT_SESSION_COOKIE)?.value;
  const existingStoryId = existingToken
    ? verifyDraftToken(existingToken)
    : null;

  if (existingStoryId) {
    const existing = await prisma.story.findUnique({
      where: { id: existingStoryId },
      select: {
        id: true,
        shortCode: true,
        occasionId: true,
        status: true,
      },
    });

    if (
      existing &&
      existing.occasionId === occasion.id &&
      existing.status === "DRAFT"
    ) {
      return {
        ok: true,
        data: { storyId: existing.id, shortCode: existing.shortCode },
      };
    }
  }

  const consent = parseConsentValue(store.get(CONSENT_COOKIE_NAME)?.value);

  for (let attempt = 0; attempt < MAX_SHORT_CODE_ATTEMPTS; attempt++) {
    const shortCode = generateShortCode();
    try {
      const created = await prisma.story.create({
        data: {
          occasionId: occasion.id,
          themeId: occasion.defaultTheme,
          shortCode,
          recipientNames: [],
          dedication: "",
          marketingConsent: consent === "accepted",
        },
        select: { id: true, shortCode: true },
      });

      const signedToken = signDraftToken(created.id);
      store.set(
        DRAFT_SESSION_COOKIE,
        signedToken,
        getDraftSessionCookieOptions()
      );

      return {
        ok: true,
        data: { storyId: created.id, shortCode: created.shortCode },
      };
    } catch (err) {
      if (isUniqueConstraintError(err) && attempt < MAX_SHORT_CODE_ATTEMPTS - 1) {
        continue;
      }
      throw err;
    }
  }

  return {
    ok: false,
    code: "INTERNAL_ERROR",
    error: "Não foi possível criar o rascunho. Tente novamente.",
  };
}

/**
 * Updates editable fields of a draft or post-purchase editable story.
 */
export async function updateDraftFieldsAction(
  storyId: string,
  patch: UpdateStoryPatch
): Promise<ActionResult<void>> {
  const parsed = UpdateStoryPatchSchema.safeParse(patch);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Dados inválidos para atualizar a história.",
    };
  }

  const auth = await authorizeStoryMutation(storyId);
  if (!auth.ok) {
    return auth;
  }

  const { story } = auth;
  const data = parsed.data;

  if (data.themeId !== undefined) {
    const occasion = getOccasion(story.occasionId);
    if (!occasion || !occasion.themes.includes(data.themeId)) {
      return {
        ok: false,
        code: "VALIDATION_ERROR",
        error: "Tema inválido para esta ocasião.",
      };
    }

    if (story.status === "PAID" && story.planId) {
      const plan = getPlan(story.planId as PlanId);
      const themeIndex = occasion.themes.indexOf(data.themeId);
      if (plan.maxThemes !== null && themeIndex >= plan.maxThemes) {
        return {
          ok: false,
          code: "PLAN_LIMIT_EXCEEDED",
          error: "Este tema não está disponível no plano atual.",
        };
      }
    }
  }

  if (story.status === "PAID" && story.planId) {
    const plan = getPlan(story.planId as PlanId);
    if (data.musicUrl && !plan.allowMusic) {
      return {
        ok: false,
        code: "PLAN_LIMIT_EXCEEDED",
        error: "Música não está disponível no plano atual.",
      };
    }
    if (data.openAt && !plan.allowScheduledDelivery) {
      return {
        ok: false,
        code: "PLAN_LIMIT_EXCEEDED",
        error: "Agendamento de abertura não está disponível no plano atual.",
      };
    }
    if (data.surprisePin && !plan.allowSurpriseMode) {
      return {
        ok: false,
        code: "PLAN_LIMIT_EXCEEDED",
        error: "PIN de acesso exige o plano Completo ou superior.",
      };
    }
  }

  const { surprisePin, ...restData } = data;
  const pinUpdate =
    surprisePin !== undefined
      ? { surprisePinHash: surprisePin ? hashStoryPin(surprisePin) : null }
      : {};

  await prisma.story.update({
    where: { id: story.id },
    data: {
      ...restData,
      ...pinUpdate,
      ...(restData.openAt !== undefined ? { openReminderSentAt: null } : {}),
    },
  });

  revalidateStoryIfPaid(story);
  return { ok: true, data: undefined };
}

/**
 * Issues a presigned upload URL for browser-direct PUT upload.
 * Returns `{ uploadUrl, storageKey, requiredHeaders }` so the client sends all
 * signed headers verbatim.
 */
export async function requestUploadUrlAction(
  storyId: string,
  input: {
    mimeType: string;
    sizeBytes: number;
    role: MediaRole;
    momentId?: string;
  }
): Promise<ActionResult<UploadUrlResult>> {
  const parsed = RequestUploadUrlInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Parâmetros de upload inválidos.",
    };
  }

  const kind = inferMediaKindFromMime(parsed.data.mimeType);
  if (!kind) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Tipo de arquivo não suportado.",
    };
  }

  const auth = await authorizeStoryMutation(storyId);
  if (!auth.ok) {
    return auth;
  }

  const { story } = auth;

  if (parsed.data.momentId) {
    const moment = await prisma.moment.findFirst({
      where: { id: parsed.data.momentId, storyId: story.id },
      select: { id: true },
    });
    if (!moment) {
      return {
        ok: false,
        code: "NOT_FOUND",
        error: "Momento não encontrado nesta história.",
      };
    }
  }

  const roleOrPlanError = await validateMediaRoleAndPlan({
    story,
    kind,
    role: parsed.data.role,
  });
  if (roleOrPlanError) {
    return roleOrPlanError;
  }

  try {
    const result = await getStorage().createUploadUrl({
      storyId: story.id,
      kind,
      mimeType: parsed.data.mimeType,
      sizeBytes: parsed.data.sizeBytes,
    });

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

/**
 * Registers an uploaded media object in PostgreSQL after the browser PUT succeeds.
 */
export async function registerMediaAction(
  storyId: string,
  input: RegisterMediaInput
): Promise<ActionResult<{ mediaId: string }>> {
  const parsed = RegisterMediaInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Dados de mídia inválidos.",
    };
  }

  const auth = await authorizeStoryMutation(storyId);
  if (!auth.ok) {
    return auth;
  }

  const { story } = auth;
  const data = parsed.data;

  if (
    !data.storageKey.startsWith(`stories/${story.id}/`) ||
    data.storageKey.split("/").includes("..")
  ) {
    return {
      ok: false,
      code: "FORBIDDEN",
      error: "Arquivo não pertence a esta história.",
    };
  }

  try {
    validateUploadParams({
      storyId: story.id,
      kind: data.kind,
      mimeType: data.mimeType,
      sizeBytes: data.sizeBytes,
    });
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

  if (
    data.role === "MOMENT" &&
    (data.kind === "AUDIO" || data.kind === "VIDEO") &&
    (typeof data.durationSec !== "number" || data.durationSec <= 0)
  ) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error:
        data.kind === "VIDEO"
          ? "Informe uma duração válida para o vídeo."
          : "Informe uma duração válida para o áudio.",
    };
  }

  if (
    data.kind === "AUDIO" &&
    typeof data.durationSec === "number" &&
    data.durationSec > MAX_AUDIO_DURATION_SEC
  ) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: `O áudio deve ter no máximo ${MAX_AUDIO_DURATION_SEC} segundos.`,
    };
  }

  if (data.kind === "VIDEO" && typeof data.durationSec === "number") {
    const maxDuration =
      data.role === "GALLERY_VIDEO"
        ? MAX_GALLERY_VIDEO_DURATION_SEC
        : MAX_VIDEO_DURATION_SEC;
    if (data.durationSec > maxDuration) {
      return {
        ok: false,
        code: "VALIDATION_ERROR",
        error: `O vídeo deve ter no máximo ${maxDuration} segundos.`,
      };
    }
  }

  if (data.momentId) {
    const moment = await prisma.moment.findFirst({
      where: { id: data.momentId, storyId: story.id },
      select: { id: true },
    });
    if (!moment) {
      return {
        ok: false,
        code: "NOT_FOUND",
        error: "Momento não encontrado nesta história.",
      };
    }
  }

  const roleOrPlanError = await validateMediaRoleAndPlan({
    story,
    kind: data.kind,
    role: data.role,
  });
  if (roleOrPlanError) {
    return roleOrPlanError;
  }

  const created = await prisma.media.create({
    data: {
      storyId: story.id,
      momentId: data.momentId ?? null,
      kind: data.kind,
      storageKey: data.storageKey,
      mimeType: normalizeMimeType(data.mimeType),
      sizeBytes: data.sizeBytes,
      width: data.width ?? null,
      height: data.height ?? null,
      durationSec: data.durationSec ?? null,
      transcript: data.transcript ?? null,
      role: data.role,
    },
    select: { id: true },
  });

  revalidateStoryIfPaid(story);
  return { ok: true, data: { mediaId: created.id } };
}

/**
 * Deletes a media record owned by `storyId` and removes the underlying object
 * from storage.
 */
export async function deleteMediaAction(
  storyId: string,
  mediaId: string
): Promise<ActionResult<void>> {
  const parsedMediaId = z.string().trim().min(1).safeParse(mediaId);
  if (!parsedMediaId.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Identificador de mídia inválido.",
    };
  }

  const auth = await authorizeStoryMutation(storyId);
  if (!auth.ok) {
    return auth;
  }

  const { story } = auth;
  const media = await prisma.media.findFirst({
    where: { id: parsedMediaId.data, storyId: story.id },
    select: { id: true, storageKey: true },
  });

  if (!media) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "Mídia não encontrada.",
    };
  }

  await prisma.media.delete({ where: { id: media.id } });
  await getStorage()
    .delete(media.storageKey)
    .catch(() => undefined);

  revalidateStoryIfPaid(story);
  return { ok: true, data: undefined };
}

/**
 * Permanently deletes a story and all associated data (moments, media, payments,
 * tokens, reactions, AI usages). Also removes all stored files from cloud storage.
 * LGPD-compliant complete data erasure.
 */
export async function deleteStoryAction(
  storyId: string
): Promise<ActionResult<void>> {
  const auth = await authorizeStoryMutation(storyId);
  if (!auth.ok) {
    return auth;
  }

  const { story } = auth;

  // Collect all storage keys before deleting DB records
  const allMedia = await prisma.media.findMany({
    where: { storyId: story.id },
    select: { storageKey: true },
  });

  // Cascade delete removes moments, media, payments, tokens, reactions, AI usages
  await prisma.story.delete({ where: { id: story.id } });

  // Clean up storage objects
  if (allMedia.length > 0) {
    const storage = getStorage();
    await Promise.allSettled(
      allMedia.map((m) => storage.delete(m.storageKey))
    );
  }

  // Clear the session cookie
  const store = await cookies();
  store.delete(DRAFT_SESSION_COOKIE);

  return { ok: true, data: undefined };
}
