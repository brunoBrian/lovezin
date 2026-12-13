import {
  PLAN_RANK,
  validateStoryAgainstPlan,
  type PlanExcess,
  type PlanId,
  type StoryPlanCheckInput,
} from "@/lib/plans";
import type { CreatorStepId, MomentosSubStep } from "./creator-steps";

export type PlanChoiceResult =
  | { kind: "apply"; planId: PlanId }
  | {
      kind: "warn";
      chosen: PlanId;
      excesses: PlanExcess[];
      suggested: PlanId;
    };

/**
 * Decide o que acontece ao escolher um plano na etapa "Revisar e pagar":
 * se a história cabe, aplica; se não, avisa (escolha provisória) e sugere o
 * menor plano que comporta todos os excessos.
 */
export function choosePlan(
  input: StoryPlanCheckInput,
  chosen: PlanId
): PlanChoiceResult {
  const excesses = validateStoryAgainstPlan(input, chosen);
  if (excesses.length === 0) {
    return { kind: "apply", planId: chosen };
  }

  let suggested: PlanId = chosen;
  for (const item of excesses) {
    if (item.requiredPlan && PLAN_RANK[item.requiredPlan] > PLAN_RANK[suggested]) {
      suggested = item.requiredPlan;
    }
  }
  return { kind: "warn", chosen, excesses, suggested };
}

/**
 * Quantidade de linhas `Media` com `kind: "PHOTO"` que o servidor conta no
 * checkout (`src/actions/checkout.ts`): fotos anexadas a momentos
 * (role MOMENT) + fotos da galeria (role GALLERY).
 */
export function countStoryPhotos(
  moments: ReadonlyArray<{ photoUrl?: string | null }>,
  galleryPhotoCount: number
): number {
  return moments.filter((m) => Boolean(m.photoUrl)).length + galleryPhotoCount;
}

/**
 * Monta a entrada de `validateStoryAgainstPlan` no cliente com as mesmas
 * regras do servidor (`createCheckoutPixAction`).
 */
export function buildPlanCheckInput(args: {
  moments: ReadonlyArray<{ kind?: string | null; photoUrl?: string | null }>;
  photoCount: number;
  themeId: string;
  occasionThemes: readonly string[];
  musicUrl: string | null | undefined;
}): StoryPlanCheckInput {
  const rawThemeIdx = args.occasionThemes.indexOf(args.themeId);
  return {
    momentCount: args.moments.length,
    photoCount: args.photoCount,
    themeIndexInOccasion: rawThemeIdx >= 0 ? rawThemeIdx : 0,
    hasMusic: Boolean(args.musicUrl && args.musicUrl.trim().length > 0),
    hasAudioOrVideoMoment: args.moments.some(
      (m) => m.kind === "AUDIO" || m.kind === "VIDEO"
    ),
    hasSealedMoment: args.moments.some((m) => m.kind === "SEALED"),
  };
}

export interface AdjustTarget {
  step: CreatorStepId;
  subStep?: MomentosSubStep;
}

/** Etapa/sub-etapa onde o primeiro excesso pode ser ajustado. */
export function adjustTargetFor(excesses: readonly PlanExcess[]): AdjustTarget {
  switch (excesses[0]?.kind) {
    case "PHOTOS":
      return { step: "momentos", subStep: "galeria" };
    case "THEME":
    case "MUSIC":
      return { step: "aparencia" };
    case "MOMENTS":
    case "AUDIO_VIDEO":
    case "SEALED":
    default:
      return { step: "momentos", subStep: "linha-do-tempo" };
  }
}
