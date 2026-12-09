/**
 * Domain definitions and server/client validation rules for Recordarme V2 plans.
 *
 * Pure domain module (no database or secret dependencies) so it can be shared
 * between Server Actions (authoritative enforcement) and Client Components
 * (displaying plan cards and upgrade pricing).
 */

export type PlanId = "essencial" | "completo" | "inesquecivel";

export type AiAccessTier =
  | "free_trial_only"
  | "quota_standard"
  | "quota_extended";

export interface PlanDefinition {
  id: PlanId;
  name: string;
  priceCents: number;
  highlighted: boolean;
  /** Maximum number of moments; `null` means unlimited. */
  maxMoments: number | null;
  maxPhotos: number;
  /** Maximum number of themes available per occasion; `null` means all themes. */
  maxThemes: number | null;
  allowMusic: boolean;
  allowSurpriseMode: boolean;
  allowScheduledDelivery: boolean;
  allowOpenAlert: boolean;
  /** Post-purchase edit window in days; `null` means forever. */
  editWindowDays: number | null;
  allowAudioOrVideoMoments: boolean;
  allowTellByAudio: boolean;
  allowSealedMoments: boolean;
  allowReaction: boolean;
  aiAccess: AiAccessTier;
  aiRewritesLimit: number;
  aiMagicDraftsLimit: number;
  aiArcLimit: number;
}

export const PLAN_ORDER: readonly PlanId[] = [
  "essencial",
  "completo",
  "inesquecivel",
];

export const PLAN_RANK: Record<PlanId, number> = {
  essencial: 0,
  completo: 1,
  inesquecivel: 2,
};

export const PLANS: Record<PlanId, PlanDefinition> = {
  essencial: {
    id: "essencial",
    name: "Essencial",
    priceCents: 1990,
    highlighted: false,
    maxMoments: 5,
    maxPhotos: 15,
    maxThemes: 2,
    allowMusic: false,
    allowSurpriseMode: false,
    allowScheduledDelivery: true,
    allowOpenAlert: true,
    editWindowDays: 30,
    allowAudioOrVideoMoments: false,
    allowTellByAudio: false,
    allowSealedMoments: false,
    allowReaction: false,
    aiAccess: "free_trial_only",
    aiRewritesLimit: 0,
    aiMagicDraftsLimit: 0,
    aiArcLimit: 0,
  },
  completo: {
    id: "completo",
    name: "Completo",
    priceCents: 3490,
    highlighted: true,
    maxMoments: 30,
    maxPhotos: 30,
    maxThemes: null,
    allowMusic: true,
    allowSurpriseMode: true,
    allowScheduledDelivery: true,
    allowOpenAlert: true,
    editWindowDays: null,
    allowAudioOrVideoMoments: true,
    allowTellByAudio: true,
    allowSealedMoments: false,
    allowReaction: false,
    aiAccess: "quota_standard",
    aiRewritesLimit: 20,
    aiMagicDraftsLimit: 3,
    aiArcLimit: 5,
  },
  inesquecivel: {
    id: "inesquecivel",
    name: "Inesquecível",
    priceCents: 5990,
    highlighted: false,
    maxMoments: null,
    maxPhotos: 50,
    maxThemes: null,
    allowMusic: true,
    allowSurpriseMode: true,
    allowScheduledDelivery: true,
    allowOpenAlert: true,
    editWindowDays: null,
    allowAudioOrVideoMoments: true,
    allowTellByAudio: true,
    allowSealedMoments: true,
    allowReaction: true,
    aiAccess: "quota_extended",
    aiRewritesLimit: 60,
    aiMagicDraftsLimit: 5,
    aiArcLimit: 10,
  },
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Returns the plan definition for a given `PlanId`, throwing if unknown.
 */
export function getPlan(id: PlanId): PlanDefinition {
  const plan = PLANS[id];
  if (!plan) {
    throw new Error(`Unknown plan id: ${String(id)}`);
  }
  return plan;
}

/**
 * Returns the highest-tier approved plan for a story, or `null` when none exist.
 */
export function getEffectivePlan(approvedPlanIds: PlanId[]): PlanId | null {
  if (approvedPlanIds.length === 0) {
    return null;
  }

  let highest: PlanId | null = null;
  for (const id of approvedPlanIds) {
    if (!(id in PLAN_RANK)) {
      throw new Error(`Unknown plan id: ${String(id)}`);
    }
    if (highest === null || PLAN_RANK[id] > PLAN_RANK[highest]) {
      highest = id;
    }
  }
  return highest;
}

/**
 * Computes the price difference in cents to upgrade from `from` to `to`.
 * Rejects downgrades and same-plan upgrades.
 */
export function getUpgradePriceCents(from: PlanId, to: PlanId): number {
  const fromPlan = getPlan(from);
  const toPlan = getPlan(to);

  if (PLAN_RANK[to] <= PLAN_RANK[from]) {
    throw new Error(`Cannot upgrade from "${from}" to "${to}"`);
  }

  return toPlan.priceCents - fromPlan.priceCents;
}

/**
 * Computes the expiration timestamp for post-purchase editing, or `null` if unlimited.
 */
export function computeEditUntil(planId: PlanId, paidAt: Date): Date | null {
  const plan = getPlan(planId);
  if (plan.editWindowDays === null) {
    return null;
  }
  return new Date(paidAt.getTime() + plan.editWindowDays * MS_PER_DAY);
}

export interface StoryPlanCheckInput {
  momentCount: number;
  photoCount: number;
  themeIndexInOccasion: number;
  hasMusic: boolean;
  hasAudioOrVideoMoment: boolean;
  hasSealedMoment: boolean;
}

export type PlanExcessKind =
  | "MOMENTS"
  | "PHOTOS"
  | "THEME"
  | "MUSIC"
  | "AUDIO_VIDEO"
  | "SEALED";

export interface PlanExcess {
  kind: PlanExcessKind;
  current: number | boolean;
  limit: number | boolean;
  requiredPlan: PlanId | null;
}

function findSmallestPlanFor(
  predicate: (plan: PlanDefinition) => boolean
): PlanId | null {
  for (const id of PLAN_ORDER) {
    if (predicate(PLANS[id])) {
      return id;
    }
  }
  return null;
}

/**
 * Validates story content against the given plan without truncating anything,
 * returning structured excess entries for every exceeded limit or gated feature.
 */
export function validateStoryAgainstPlan(
  input: StoryPlanCheckInput,
  planId: PlanId
): PlanExcess[] {
  const plan = getPlan(planId);
  const excesses: PlanExcess[] = [];

  if (plan.maxMoments !== null && input.momentCount > plan.maxMoments) {
    excesses.push({
      kind: "MOMENTS",
      current: input.momentCount,
      limit: plan.maxMoments,
      requiredPlan: findSmallestPlanFor(
        (candidate) =>
          candidate.maxMoments === null ||
          input.momentCount <= candidate.maxMoments
      ),
    });
  }

  if (input.photoCount > plan.maxPhotos) {
    excesses.push({
      kind: "PHOTOS",
      current: input.photoCount,
      limit: plan.maxPhotos,
      requiredPlan: findSmallestPlanFor(
        (candidate) => input.photoCount <= candidate.maxPhotos
      ),
    });
  }

  if (plan.maxThemes !== null && input.themeIndexInOccasion >= plan.maxThemes) {
    excesses.push({
      kind: "THEME",
      current: input.themeIndexInOccasion + 1,
      limit: plan.maxThemes,
      requiredPlan: findSmallestPlanFor(
        (candidate) =>
          candidate.maxThemes === null ||
          input.themeIndexInOccasion < candidate.maxThemes
      ),
    });
  }

  if (input.hasMusic && !plan.allowMusic) {
    excesses.push({
      kind: "MUSIC",
      current: true,
      limit: false,
      requiredPlan: findSmallestPlanFor((candidate) => candidate.allowMusic),
    });
  }

  if (input.hasAudioOrVideoMoment && !plan.allowAudioOrVideoMoments) {
    excesses.push({
      kind: "AUDIO_VIDEO",
      current: true,
      limit: false,
      requiredPlan: findSmallestPlanFor(
        (candidate) => candidate.allowAudioOrVideoMoments
      ),
    });
  }

  if (input.hasSealedMoment && !plan.allowSealedMoments) {
    excesses.push({
      kind: "SEALED",
      current: true,
      limit: false,
      requiredPlan: findSmallestPlanFor(
        (candidate) => candidate.allowSealedMoments
      ),
    });
  }

  return excesses;
}
