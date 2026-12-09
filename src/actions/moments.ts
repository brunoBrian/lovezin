"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { getPlan, type PlanId } from "@/lib/plans";
import { getStorage } from "@/lib/storage";
import {
  authorizeStoryMutation,
  revalidateStoryIfPaid,
  type ActionResult,
} from "./_shared";

const MomentKindSchema = z.enum(["STANDARD", "AUDIO", "VIDEO", "SEALED"]);

const NullableDateSchema = z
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
  .refine((date) => date === null || !Number.isNaN(date.getTime()), "Data inválida");

const AddMomentInputSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    text: z.string().max(5000).default(""),
    date: z.string().trim().max(100).nullable().optional(),
    transition: z.string().trim().max(500).nullable().optional(),
    kind: MomentKindSchema.default("STANDARD"),
    unlockAt: NullableDateSchema.optional(),
    photoMediaId: z.string().trim().min(1).nullable().optional(),
  })
  .strict();

export type AddMomentInput = z.input<typeof AddMomentInputSchema>;

const UpdateMomentPatchSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    text: z.string().max(5000).optional(),
    date: z.string().trim().max(100).nullable().optional(),
    transition: z.string().trim().max(500).nullable().optional(),
    kind: MomentKindSchema.optional(),
    unlockAt: NullableDateSchema.optional(),
  })
  .strict();

export type UpdateMomentPatch = z.input<typeof UpdateMomentPatchSchema>;

const ReorderMomentsInputSchema = z
  .array(z.string().trim().min(1))
  .min(1)
  .max(200)
  .refine(
    (ids) => new Set(ids).size === ids.length,
    "Lista de momentos contém duplicatas."
  );

function checkMomentKindAgainstPlan(
  kind: z.infer<typeof MomentKindSchema>,
  planId: PlanId
): ActionResult<never> | null {
  const plan = getPlan(planId);
  if ((kind === "AUDIO" || kind === "VIDEO") && !plan.allowAudioOrVideoMoments) {
    return {
      ok: false,
      code: "PLAN_LIMIT_EXCEEDED",
      error: "Momentos em áudio ou vídeo exigem o plano Inesquecível.",
    };
  }
  if (kind === "SEALED" && !plan.allowSealedMoments) {
    return {
      ok: false,
      code: "PLAN_LIMIT_EXCEEDED",
      error: "Momentos selados exigem o plano Inesquecível.",
    };
  }
  return null;
}

/**
 * Adds a new moment to a story, enforcing plan limits when the story is PAID.
 */
export async function addMomentAction(
  storyId: string,
  input: AddMomentInput
): Promise<ActionResult<{ momentId: string; position: number }>> {
  const parsed = AddMomentInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Dados do momento inválidos.",
    };
  }

  const auth = await authorizeStoryMutation(storyId);
  if (!auth.ok) {
    return auth;
  }

  const { story } = auth;
  const data = parsed.data;

  if (data.kind === "SEALED" && !data.unlockAt) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Informe a data de abertura da carta lacrada.",
    };
  }

  if (story.status === "PAID" && story.planId) {
    const planId = story.planId as PlanId;
    const plan = getPlan(planId);

    if (plan.maxMoments !== null) {
      const currentCount = await prisma.moment.count({
        where: { storyId: story.id },
      });
      if (currentCount >= plan.maxMoments) {
        return {
          ok: false,
          code: "PLAN_LIMIT_EXCEEDED",
          error: `Seu plano permite no máximo ${plan.maxMoments} momentos.`,
        };
      }
    }

    const kindError = checkMomentKindAgainstPlan(data.kind, planId);
    if (kindError) {
      return kindError;
    }
  }

  if (data.photoMediaId) {
    const media = await prisma.media.findFirst({
      where: {
        id: data.photoMediaId,
        storyId: story.id,
        kind: "PHOTO",
        role: "MOMENT",
      },
      select: { id: true },
    });
    if (!media) {
      return {
        ok: false,
        code: "NOT_FOUND",
        error: "Foto não encontrada nesta história.",
      };
    }
  }

  const lastMoment = await prisma.moment.findFirst({
    where: { storyId: story.id },
    orderBy: { position: "desc" },
    select: { position: true },
  });
  const nextPosition = lastMoment ? lastMoment.position + 1 : 0;

  const created = await prisma.moment.create({
    data: {
      storyId: story.id,
      position: nextPosition,
      title: data.title,
      text: data.text,
      date: data.date ?? null,
      transition: data.transition ?? null,
      kind: data.kind,
      unlockAt: data.unlockAt ?? null,
    },
    select: { id: true, position: true },
  });

  if (data.photoMediaId) {
    await prisma.media.update({
      where: { id: data.photoMediaId },
      data: { momentId: created.id },
    });
  }

  revalidateStoryIfPaid(story);
  return {
    ok: true,
    data: { momentId: created.id, position: created.position },
  };
}

/**
 * Updates an existing moment belonging to `storyId`.
 */
export async function updateMomentAction(
  storyId: string,
  momentId: string,
  patch: UpdateMomentPatch
): Promise<ActionResult<void>> {
  const parsedMomentId = z.string().trim().min(1).safeParse(momentId);
  const parsedPatch = UpdateMomentPatchSchema.safeParse(patch);
  if (!parsedMomentId.success || !parsedPatch.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Dados inválidos para atualizar o momento.",
    };
  }

  const auth = await authorizeStoryMutation(storyId);
  if (!auth.ok) {
    return auth;
  }

  const { story } = auth;
  const existing = await prisma.moment.findFirst({
    where: { id: parsedMomentId.data, storyId: story.id },
    select: { id: true, kind: true, unlockAt: true },
  });

  if (!existing) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "Momento não encontrado.",
    };
  }

  const nextKind = parsedPatch.data.kind ?? existing.kind;
  const nextUnlockAt =
    parsedPatch.data.unlockAt !== undefined
      ? parsedPatch.data.unlockAt
      : existing.unlockAt;

  if (nextKind === "SEALED" && !nextUnlockAt) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Informe a data de abertura da carta lacrada.",
    };
  }

  if (
    story.status === "PAID" &&
    story.planId &&
    parsedPatch.data.kind !== undefined
  ) {
    const kindError = checkMomentKindAgainstPlan(
      parsedPatch.data.kind,
      story.planId as PlanId
    );
    if (kindError) {
      return kindError;
    }
  }

  const updateData = {
    ...parsedPatch.data,
    ...(parsedPatch.data.kind !== undefined &&
    parsedPatch.data.kind !== "SEALED" &&
    parsedPatch.data.unlockAt === undefined
      ? { unlockAt: null }
      : {}),
  };

  await prisma.moment.update({
    where: { id: existing.id },
    data: updateData,
  });

  revalidateStoryIfPaid(story);
  return { ok: true, data: undefined };
}

/**
 * Deletes a moment belonging to `storyId`.
 */
export async function deleteMomentAction(
  storyId: string,
  momentId: string
): Promise<ActionResult<void>> {
  const parsedMomentId = z.string().trim().min(1).safeParse(momentId);
  if (!parsedMomentId.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Identificador de momento inválido.",
    };
  }

  const auth = await authorizeStoryMutation(storyId);
  if (!auth.ok) {
    return auth;
  }

  const { story } = auth;
  const existing = await prisma.moment.findFirst({
    where: { id: parsedMomentId.data, storyId: story.id },
    select: { id: true },
  });

  if (!existing) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "Momento não encontrado.",
    };
  }

  const attachedMedia = await prisma.media.findMany({
    where: { momentId: existing.id, storyId: story.id },
    select: { id: true, storageKey: true },
  });

  await prisma.$transaction([
    prisma.media.deleteMany({
      where: { momentId: existing.id, storyId: story.id },
    }),
    prisma.moment.delete({ where: { id: existing.id } }),
  ]);

  if (attachedMedia.length > 0) {
    const storage = getStorage();
    await Promise.allSettled(
      attachedMedia.map((media) => storage.delete(media.storageKey))
    );
  }

  revalidateStoryIfPaid(story);
  return { ok: true, data: undefined };
}

/**
 * Reorders moments in a single database transaction, assigning positions `0..N-1`.
 */
export async function reorderMomentsAction(
  storyId: string,
  orderedMomentIds: string[]
): Promise<ActionResult<void>> {
  const parsedIds = ReorderMomentsInputSchema.safeParse(orderedMomentIds);
  if (!parsedIds.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Ordem de momentos inválida.",
    };
  }

  const auth = await authorizeStoryMutation(storyId);
  if (!auth.ok) {
    return auth;
  }

  const { story } = auth;
  const existingMoments = await prisma.moment.findMany({
    where: { storyId: story.id },
    select: { id: true },
  });
  const ownedIds = new Set(existingMoments.map((m) => m.id));

  for (const id of parsedIds.data) {
    if (!ownedIds.has(id)) {
      return {
        ok: false,
        code: "NOT_FOUND",
        error: "Um ou mais momentos não pertencem a esta história.",
      };
    }
  }

  await prisma.$transaction(
    parsedIds.data.map((id, position) =>
      prisma.moment.update({
        where: { id },
        data: { position },
      })
    )
  );

  revalidateStoryIfPaid(story);
  return { ok: true, data: undefined };
}
