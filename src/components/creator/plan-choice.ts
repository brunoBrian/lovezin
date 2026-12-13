import {
  PLAN_ORDER,
  PLAN_RANK,
  PLANS,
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
      /** Menor plano (a partir do escolhido) que comporta a história inteira; `null` se nenhum comporta. */
      suggested: PlanId | null;
    };

/**
 * Decide o que acontece ao escolher um plano na etapa "Revisar e pagar":
 * se a história cabe, aplica; se não, avisa (escolha provisória) e sugere o
 * menor plano acima do escolhido que comporta a história inteira (ou nenhum).
 */
export function choosePlan(
  input: StoryPlanCheckInput,
  chosen: PlanId
): PlanChoiceResult {
  const excesses = validateStoryAgainstPlan(input, chosen);
  if (excesses.length === 0) {
    return { kind: "apply", planId: chosen };
  }

  const suggested =
    PLAN_ORDER.find(
      (planId) =>
        PLAN_RANK[planId] > PLAN_RANK[chosen] &&
        validateStoryAgainstPlan(input, planId).length === 0
    ) ?? null;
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

/** Frase que explica um excesso em relação ao plano `planId`. */
export function describeExcess(item: PlanExcess, planId: PlanId): string {
  const planName = PLANS[planId].name;
  switch (item.kind) {
    case "MOMENTS":
      return `Sua história tem ${item.current} momentos (o plano ${planName} permite até ${item.limit}).`;
    case "PHOTOS":
      return `Sua história tem ${item.current} fotos (o plano ${planName} permite até ${item.limit}).`;
    case "THEME":
      return `O tema escolhido não está incluído no plano ${planName}.`;
    case "MUSIC":
      return `A música de fundo não está disponível no plano ${planName}.`;
    case "AUDIO_VIDEO":
      return `Momentos em áudio ou vídeo exigem o plano Inesquecível.`;
    case "SEALED":
      return `Momentos selados exigem o plano Inesquecível.`;
  }
}

/**
 * Índice (na ordem exibida) do primeiro momento fora do plano, ou `null`
 * quando todos cabem.
 */
export function momentsOverLimitFrom(
  momentCount: number,
  maxMoments: number | null
): number | null {
  return maxMoments !== null && momentCount > maxMoments ? maxMoments : null;
}

/**
 * Índice da primeira foto da galeria fora do plano, ou `null`.
 *
 * Mesma contagem de `countStoryPhotos`: as fotos de momentos contam primeiro
 * (elas acompanham o momento) e a galeria ocupa o que sobra do limite; as
 * fotos da galeria acima disso ficam marcadas, na ordem exibida.
 */
export function galleryOverLimitFrom(
  moments: ReadonlyArray<{ photoUrl?: string | null }>,
  galleryPhotoCount: number,
  maxPhotos: number
): number | null {
  const momentPhotos = countStoryPhotos(moments, 0);
  const galleryAllowed = Math.max(0, maxPhotos - momentPhotos);
  return galleryPhotoCount > galleryAllowed ? galleryAllowed : null;
}
