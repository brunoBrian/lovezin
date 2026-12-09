import "server-only";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

export type AiProviderName = "google" | "openai";

export interface AiModelConfig {
  provider: AiProviderName;
  modelId: string;
}

export const DEFAULT_GOOGLE_MODEL = "gemini-2.5-flash";
export const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";

export class AiUnavailableError extends Error {
  constructor(
    message = "Serviço de IA não configurado neste ambiente. Verifique a chave de API do provedor."
  ) {
    super(message);
    this.name = "AiUnavailableError";
  }
}

export type AiQuotaDenialReason =
  | "DRAFT_LIMIT"
  | "IP_DAILY_LIMIT"
  | "PLAN_LIMIT"
  | "GLOBAL_BUDGET";

export class AiQuotaExceededError extends Error {
  readonly reason: AiQuotaDenialReason;

  constructor(reason: AiQuotaDenialReason, message?: string) {
    super(message ?? `Cota de IA excedida (${reason}).`);
    this.name = "AiQuotaExceededError";
    this.reason = reason;
  }
}

interface ModelPricingPerMillion {
  inputUsdPerMillion: number;
  outputUsdPerMillion: number;
}

const MODEL_PRICING: Record<string, ModelPricingPerMillion> = {
  "gemini-2.5-flash": { inputUsdPerMillion: 0.3, outputUsdPerMillion: 2.5 },
  "gemini-2.5-flash-lite": {
    inputUsdPerMillion: 0.1,
    outputUsdPerMillion: 0.4,
  },
  "gemini-2.0-flash": { inputUsdPerMillion: 0.1, outputUsdPerMillion: 0.4 },
  "gemini-2.5-pro": { inputUsdPerMillion: 1.25, outputUsdPerMillion: 10.0 },
  "gpt-4o-mini": { inputUsdPerMillion: 0.15, outputUsdPerMillion: 0.6 },
  "gpt-4o": { inputUsdPerMillion: 2.5, outputUsdPerMillion: 10.0 },
  "gpt-4.1-mini": { inputUsdPerMillion: 0.4, outputUsdPerMillion: 1.6 },
  "gpt-4.1-nano": { inputUsdPerMillion: 0.1, outputUsdPerMillion: 0.4 },
};

const FALLBACK_PRICING: ModelPricingPerMillion = {
  inputUsdPerMillion: 1.0,
  outputUsdPerMillion: 4.0,
};

export function getAiModelConfig(
  env: Record<string, string | undefined> = process.env
): AiModelConfig {
  const rawProvider = env.AI_PROVIDER?.trim().toLowerCase();
  const provider: AiProviderName =
    rawProvider === "openai" ? "openai" : "google";

  const rawModel = env.AI_MODEL?.trim();
  const modelId =
    rawModel && rawModel.length > 0
      ? rawModel
      : provider === "openai"
        ? DEFAULT_OPENAI_MODEL
        : DEFAULT_GOOGLE_MODEL;

  return { provider, modelId };
}

function getProviderApiKey(
  provider: AiProviderName,
  env: Record<string, string | undefined> = process.env
): string | null {
  const raw =
    provider === "openai"
      ? env.OPENAI_API_KEY
      : env.GOOGLE_GENERATIVE_AI_API_KEY;
  const trimmed = raw?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

export function isAiConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  const { provider } = getAiModelConfig(env);
  return getProviderApiKey(provider, env) !== null;
}

export function getAiLanguageModel(
  env: Record<string, string | undefined> = process.env
): {
  model: LanguageModel;
  config: AiModelConfig;
} {
  const config = getAiModelConfig(env);
  const apiKey = getProviderApiKey(config.provider, env);

  if (!apiKey) {
    throw new AiUnavailableError();
  }

  if (config.provider === "openai") {
    const openai = createOpenAI({ apiKey });
    return { model: openai(config.modelId), config };
  }

  const google = createGoogleGenerativeAI({ apiKey });
  return { model: google(config.modelId), config };
}

/**
 * Estimates call cost in micro-USD (1 USD = 1_000_000 micros).
 * Since USD/1M tokens == micro-USD/token, `tokens * usdPerMillion` gives exact micros.
 */
export function estimateCostUsdMicros(
  modelId: string,
  inputTokens: number,
  outputTokens: number
): number {
  const safeInput = Math.max(0, Number.isFinite(inputTokens) ? inputTokens : 0);
  const safeOutput = Math.max(
    0,
    Number.isFinite(outputTokens) ? outputTokens : 0
  );

  if (safeInput === 0 && safeOutput === 0) {
    return 0;
  }

  const pricing = MODEL_PRICING[modelId] ?? FALLBACK_PRICING;
  const totalMicros =
    safeInput * pricing.inputUsdPerMillion +
    safeOutput * pricing.outputUsdPerMillion;

  return Math.ceil(totalMicros);
}
