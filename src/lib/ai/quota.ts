import "server-only";
import { createHmac } from "node:crypto";
import { prisma } from "@/lib/db";
import { PLANS, type PlanId } from "@/lib/plans";
import {
  AiQuotaExceededError,
  estimateCostUsdMicros,
  type AiQuotaDenialReason,
} from "./provider";

export { AiQuotaExceededError, type AiQuotaDenialReason };

export const DRAFT_FREE_REWRITES = 3;
export const DRAFT_FREE_MAGIC_DRAFTS = 1;
export const DRAFT_FREE_ARCS = 0;
export const IP_DAILY_FREE_LIMIT = 10;
export const DEFAULT_DAILY_BUDGET_USD_MICROS = 5_000_000; // US$ 5/dia

export type AiFeature = "rewrite" | "magic_draft" | "arc";

export type AiQuotaResult =
  | { allowed: true; remaining: number }
  | { allowed: false; reason: AiQuotaDenialReason };

export interface CheckAiQuotaParams {
  storyId: string;
  storyStatus: "DRAFT" | "AWAITING_PAYMENT" | "PAID";
  planId?: PlanId | null;
  feature: AiFeature;
  ipHash: string;
}

export interface RecordAiUsageParams {
  storyId: string;
  feature: AiFeature;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsdMicros?: number;
  ipHash: string;
}

export interface StoryAiUsageSummary {
  rewriteCount: number;
  magicDraftCount: number;
  arcCount: number;
  totalCalls: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCostUsdMicros: number;
}

export interface AiQuotaDb {
  aiUsage: {
    count(args: {
      where: {
        storyId?: string;
        feature?: string;
        ipHash?: string;
        createdAt?: { gte?: Date };
      };
    }): Promise<number>;
    aggregate(args: {
      where: {
        createdAt?: { gte?: Date };
      };
      _sum: { costUsdMicros: true };
    }): Promise<{ _sum: { costUsdMicros: number | null } }>;
    create(args: {
      data: {
        storyId: string;
        feature: string;
        model: string;
        inputTokens: number;
        outputTokens: number;
        costUsdMicros: number;
        ipHash: string;
        createdAt?: Date;
      };
    }): Promise<{ id: string }>;
    findMany(args: {
      where: { storyId: string };
      select?: {
        feature: true;
        inputTokens: true;
        outputTokens: true;
        costUsdMicros: true;
      };
    }): Promise<
      Array<{
        feature: string;
        inputTokens: number;
        outputTokens: number;
        costUsdMicros: number;
      }>
    >;
  };
}

export interface AiQuotaOptions {
  db?: AiQuotaDb;
  now?: Date;
  env?: Record<string, string | undefined>;
}

const DEFAULT_IP_HASH_SALT = "recordarme-ai-ip-salt";

export function hashIp(
  ip: string,
  env: Record<string, string | undefined> = process.env
): string {
  const normalized = ip.trim().toLowerCase() || "unknown";
  const secret = env.SESSION_SECRET?.trim() || DEFAULT_IP_HASH_SALT;
  return createHmac("sha256", secret).update(normalized).digest("hex");
}

function getStartOfUtcDay(now: Date): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
}

export function getDailyBudgetUsdMicros(
  env: Record<string, string | undefined> = process.env
): number {
  const rawCents = env.AI_DAILY_BUDGET_USD_CENTS?.trim();
  if (!rawCents) {
    return DEFAULT_DAILY_BUDGET_USD_MICROS;
  }
  const parsedCents = Number(rawCents);
  if (!Number.isFinite(parsedCents) || parsedCents < 0) {
    return DEFAULT_DAILY_BUDGET_USD_MICROS;
  }
  // 1 cent = 0.01 USD = 10_000 micro-USD
  return Math.floor(parsedCents * 10_000);
}

function getDraftLimitForFeature(feature: AiFeature): number {
  switch (feature) {
    case "rewrite":
      return DRAFT_FREE_REWRITES;
    case "magic_draft":
      return DRAFT_FREE_MAGIC_DRAFTS;
    case "arc":
      return DRAFT_FREE_ARCS;
  }
}

function getPlanLimitForFeature(planId: PlanId, feature: AiFeature): number {
  const plan = PLANS[planId];
  switch (feature) {
    case "rewrite":
      return plan.aiRewritesLimit;
    case "magic_draft":
      return plan.aiMagicDraftsLimit;
    case "arc":
      return plan.aiArcLimit;
  }
}

export async function checkAiQuota(
  params: CheckAiQuotaParams,
  options: AiQuotaOptions = {}
): Promise<AiQuotaResult> {
  const db: AiQuotaDb = options.db ?? prisma;
  const now = options.now ?? new Date();
  const env = options.env ?? process.env;
  const dayStart = getStartOfUtcDay(now);

  // 1. Global daily budget cap
  const dailyBudgetMicros = getDailyBudgetUsdMicros(env);
  const dailyAggregate = await db.aiUsage.aggregate({
    where: { createdAt: { gte: dayStart } },
    _sum: { costUsdMicros: true },
  });
  const dailySpentMicros = dailyAggregate._sum.costUsdMicros ?? 0;

  if (dailySpentMicros >= dailyBudgetMicros) {
    return { allowed: false, reason: "GLOBAL_BUDGET" };
  }

  // 2. Paid story: enforce plan quota
  if (params.storyStatus === "PAID") {
    if (!params.planId || !(params.planId in PLANS)) {
      return { allowed: false, reason: "PLAN_LIMIT" };
    }

    const planLimit = getPlanLimitForFeature(params.planId, params.feature);
    if (planLimit <= 0) {
      return { allowed: false, reason: "PLAN_LIMIT" };
    }

    const usedInStory = await db.aiUsage.count({
      where: {
        storyId: params.storyId,
        feature: params.feature,
      },
    });

    if (usedInStory >= planLimit) {
      return { allowed: false, reason: "PLAN_LIMIT" };
    }

    return { allowed: true, remaining: planLimit - usedInStory };
  }

  // 3. Unpaid draft: enforce IP daily free limit first, then per-draft limit
  const ipUsedToday = await db.aiUsage.count({
    where: {
      ipHash: params.ipHash,
      createdAt: { gte: dayStart },
    },
  });

  if (ipUsedToday >= IP_DAILY_FREE_LIMIT) {
    return { allowed: false, reason: "IP_DAILY_LIMIT" };
  }

  const draftLimit = getDraftLimitForFeature(params.feature);
  if (draftLimit <= 0) {
    return { allowed: false, reason: "DRAFT_LIMIT" };
  }

  const draftUsed = await db.aiUsage.count({
    where: {
      storyId: params.storyId,
      feature: params.feature,
    },
  });

  if (draftUsed >= draftLimit) {
    return { allowed: false, reason: "DRAFT_LIMIT" };
  }

  return {
    allowed: true,
    remaining: Math.min(draftLimit - draftUsed, IP_DAILY_FREE_LIMIT - ipUsedToday),
  };
}

export async function recordAiUsage(
  params: RecordAiUsageParams,
  options: AiQuotaOptions = {}
): Promise<{ id: string; costUsdMicros: number }> {
  const db: AiQuotaDb = options.db ?? prisma;
  const costUsdMicros =
    params.costUsdMicros ??
    estimateCostUsdMicros(params.model, params.inputTokens, params.outputTokens);

  const created = await db.aiUsage.create({
    data: {
      storyId: params.storyId,
      feature: params.feature,
      model: params.model,
      inputTokens: params.inputTokens,
      outputTokens: params.outputTokens,
      costUsdMicros,
      ipHash: params.ipHash,
      ...(options.now ? { createdAt: options.now } : {}),
    },
  });

  return { id: created.id, costUsdMicros };
}

export async function getStoryAiUsageSummary(
  storyId: string,
  options: Pick<AiQuotaOptions, "db"> = {}
): Promise<StoryAiUsageSummary> {
  const db: AiQuotaDb = options.db ?? prisma;
  const rows = await db.aiUsage.findMany({
    where: { storyId },
    select: {
      feature: true,
      inputTokens: true,
      outputTokens: true,
      costUsdMicros: true,
    },
  });

  const summary: StoryAiUsageSummary = {
    rewriteCount: 0,
    magicDraftCount: 0,
    arcCount: 0,
    totalCalls: rows.length,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCostUsdMicros: 0,
  };

  for (const row of rows) {
    if (row.feature === "rewrite") summary.rewriteCount += 1;
    else if (row.feature === "magic_draft") summary.magicDraftCount += 1;
    else if (row.feature === "arc") summary.arcCount += 1;

    summary.totalInputTokens += row.inputTokens;
    summary.totalOutputTokens += row.outputTokens;
    summary.totalCostUsdMicros += row.costUsdMicros;
  }

  return summary;
}
