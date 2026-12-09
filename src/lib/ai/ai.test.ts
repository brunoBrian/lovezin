import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { casalOccasion } from "@/occasions/casal";
import { mswServer } from "@/test/msw/server";
import {
  AiUnavailableError,
  estimateCostUsdMicros,
  getAiModelConfig,
  isAiConfigured,
} from "./provider";
import {
  AiOutputValidationError,
  buildNarratorSystemPrompt,
  generateMagicDraft,
  generateMomentRewrites,
  generateNarrativeArc,
} from "./narrator";
import {
  DRAFT_FREE_MAGIC_DRAFTS,
  DRAFT_FREE_REWRITES,
  IP_DAILY_FREE_LIMIT,
  checkAiQuota,
  getStoryAiUsageSummary,
  hashIp,
  recordAiUsage,
  type AiQuotaDb,
} from "./quota";

interface StoredAiUsage {
  id: string;
  storyId: string;
  feature: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsdMicros: number;
  ipHash: string;
  createdAt: Date;
}

function createInMemoryAiUsageDb(initialRows: StoredAiUsage[] = []) {
  const rows: StoredAiUsage[] = [...initialRows];
  let seq = rows.length + 1;

  const db: AiQuotaDb = {
    aiUsage: {
      async count({ where }) {
        return rows.filter((row) => {
          if (where.storyId !== undefined && row.storyId !== where.storyId) {
            return false;
          }
          if (where.feature !== undefined && row.feature !== where.feature) {
            return false;
          }
          if (where.ipHash !== undefined && row.ipHash !== where.ipHash) {
            return false;
          }
          if (
            where.createdAt?.gte !== undefined &&
            row.createdAt.getTime() < where.createdAt.gte.getTime()
          ) {
            return false;
          }
          return true;
        }).length;
      },
      async aggregate({ where }) {
        const sum = rows
          .filter((row) => {
            if (
              where.createdAt?.gte !== undefined &&
              row.createdAt.getTime() < where.createdAt.gte.getTime()
            ) {
              return false;
            }
            return true;
          })
          .reduce((acc, row) => acc + row.costUsdMicros, 0);
        return { _sum: { costUsdMicros: sum } };
      },
      async create({ data }) {
        const row: StoredAiUsage = {
          id: `aiu_${seq++}`,
          storyId: data.storyId,
          feature: data.feature,
          model: data.model,
          inputTokens: data.inputTokens,
          outputTokens: data.outputTokens,
          costUsdMicros: data.costUsdMicros,
          ipHash: data.ipHash,
          createdAt: data.createdAt ?? new Date(),
        };
        rows.push(row);
        return row;
      },
      async findMany({ where }) {
        return rows.filter((row) => row.storyId === where.storyId);
      },
    },
  };

  return { db, rows };
}

function createGeminiJsonResponse(
  payloadText: string,
  usage = { promptTokenCount: 350, candidatesTokenCount: 150 }
) {
  return HttpResponse.json({
    candidates: [
      {
        content: {
          role: "model",
          parts: [{ text: payloadText }],
        },
        finishReason: "STOP",
      },
    ],
    usageMetadata: {
      promptTokenCount: usage.promptTokenCount,
      candidatesTokenCount: usage.candidatesTokenCount,
      totalTokenCount: usage.promptTokenCount + usage.candidatesTokenCount,
    },
  });
}

const GOOGLE_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/*";

describe("AI provider configuration and cost estimation", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.AI_PROVIDER;
    delete process.env.AI_MODEL;
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.AI_DAILY_BUDGET_USD_CENTS;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("returns false from isAiConfigured() and throws AiUnavailableError without HTTP calls when API key is missing (Review Focus #1)", async () => {
    let httpCalls = 0;
    mswServer.use(
      http.post(GOOGLE_ENDPOINT, () => {
        httpCalls += 1;
        return createGeminiJsonResponse(
          JSON.stringify({ versions: ["a", "b", "c"] })
        );
      })
    );

    expect(isAiConfigured()).toBe(false);
    expect(getAiModelConfig()).toEqual({
      provider: "google",
      modelId: "gemini-2.5-flash",
    });

    await expect(
      generateMomentRewrites({
        occasion: casalOccasion,
        tone: casalOccasion.ai.tones[0]!,
        text: "Nos conhecemos na faculdade num dia de chuva.",
      })
    ).rejects.toBeInstanceOf(AiUnavailableError);

    expect(httpCalls).toBe(0);
  });

  it("supports switching provider to openai via AI_PROVIDER", () => {
    process.env.AI_PROVIDER = "openai";
    expect(isAiConfigured()).toBe(false);
    expect(getAiModelConfig()).toEqual({
      provider: "openai",
      modelId: "gpt-4o-mini",
    });

    process.env.OPENAI_API_KEY = "sk-test-dummy";
    process.env.AI_MODEL = "gpt-4o";
    expect(isAiConfigured()).toBe(true);
    expect(getAiModelConfig()).toEqual({
      provider: "openai",
      modelId: "gpt-4o",
    });
  });

  it("estimates cost in USD micros deterministically", () => {
    // 1_000 input + 500 output tokens on gemini-2.5-flash should be > 0 and integer
    const cost = estimateCostUsdMicros("gemini-2.5-flash", 1000, 500);
    expect(Number.isInteger(cost)).toBe(true);
    expect(cost).toBeGreaterThan(0);
    expect(estimateCostUsdMicros("gemini-2.5-flash", 0, 0)).toBe(0);
  });
});

describe("AI narrator prompts and structured outputs (MSW)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.AI_PROVIDER = "google";
    process.env.AI_MODEL = "gemini-2.5-flash";
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-google-key-not-real";
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("includes occasion.ai.narratorBrief, few-shot examples, chosen tone, and fixed PT-BR narrator rules in the prompt", async () => {
    const tone = casalOccasion.ai.tones[1]!; // Leve e divertido
    let capturedBody: unknown = null;

    mswServer.use(
      http.post(GOOGLE_ENDPOINT, async ({ request }) => {
        capturedBody = await request.json();
        return createGeminiJsonResponse(
          JSON.stringify({
            versions: [
              "Versão 1 preservando Ubatuba e a chuva.",
              "Versão 2 leve sobre Ubatuba e o baralho.",
              "Versão 3 direta sobre os três dias em Ubatuba.",
            ],
          })
        );
      })
    );

    const systemPrompt = buildNarratorSystemPrompt(casalOccasion, tone);
    expect(systemPrompt).toContain(casalOccasion.ai.narratorBrief);
    expect(systemPrompt).toContain(tone.label);
    expect(systemPrompt).toContain(tone.description);
    for (const example of casalOccasion.ai.examples) {
      expect(systemPrompt).toContain(example.input);
      expect(systemPrompt).toContain(example.output);
    }
    expect(systemPrompt).toMatch(/fatos|nomes/i);
    expect(systemPrompt).toMatch(/não invent/i);
    expect(systemPrompt).toMatch(/português do Brasil|PT-BR/i);

    await generateMomentRewrites({
      occasion: casalOccasion,
      tone,
      text: "Viajamos pra Ubatuba e choveu muito.",
      recipientNames: ["Ana", "Lucas"],
    });

    expect(capturedBody).not.toBeNull();
    const serialized = JSON.stringify(capturedBody);
    expect(serialized).toContain(casalOccasion.ai.narratorBrief);
    expect(serialized).toContain(tone.label);
    expect(serialized).toContain(casalOccasion.ai.examples[0]!.input);
    expect(serialized).toContain("Ana");
    expect(serialized).toContain("Lucas");
  });

  it("returns exactly 3 Zod-validated versions from generateMomentRewrites and tracks token usage", async () => {
    mswServer.use(
      http.post(GOOGLE_ENDPOINT, () =>
        createGeminiJsonResponse(
          JSON.stringify({
            versions: [
              "Primeira versão carinhosa da memória.",
              "Segunda versão poética da memória.",
              "Terceira versão direta da memória.",
            ],
          }),
          { promptTokenCount: 410, candidatesTokenCount: 190 }
        )
      )
    );

    const result = await generateMomentRewrites({
      occasion: casalOccasion,
      tone: casalOccasion.ai.tones[0]!,
      title: "Nosso primeiro encontro",
      text: "Tomamos café na Paulista e conversamos 4 horas.",
    });

    expect(result.versions).toHaveLength(3);
    expect(result.versions[0]).toBe("Primeira versão carinhosa da memória.");
    expect(result.usage.model).toBe("gemini-2.5-flash");
    expect(result.usage.inputTokens).toBe(410);
    expect(result.usage.outputTokens).toBe(190);
    expect(result.usage.costUsdMicros).toBeGreaterThan(0);
  });

  it("fails with a controlled AiOutputValidationError when provider returns only 2 versions or invalid JSON (Review Focus #3)", async () => {
    mswServer.use(
      http.post(GOOGLE_ENDPOINT, () =>
        createGeminiJsonResponse(
          JSON.stringify({
            versions: ["Apenas versão 1", "Apenas versão 2"],
          })
        )
      )
    );

    await expect(
      generateMomentRewrites({
        occasion: casalOccasion,
        tone: casalOccasion.ai.tones[0]!,
        text: "Nos conhecemos no trabalho.",
      })
    ).rejects.toBeInstanceOf(AiOutputValidationError);

    mswServer.use(
      http.post(GOOGLE_ENDPOINT, () =>
        createGeminiJsonResponse("{not-valid-json!!!")
      )
    );

    await expect(
      generateMomentRewrites({
        occasion: casalOccasion,
        tone: casalOccasion.ai.tones[0]!,
        text: "Nos conhecemos no trabalho.",
      })
    ).rejects.toBeInstanceOf(AiOutputValidationError);
  });

  it("generates a validated MagicDraftResult and NarrativeArcResult", async () => {
    mswServer.use(
      http.post(GOOGLE_ENDPOINT, () =>
        createGeminiJsonResponse(
          JSON.stringify({
            intro: "Uma história escrita com café, chuva e risadas.",
            moments: [
              {
                title: "A cafeteria da chuva",
                text: "Começou num dia cinza perto da faculdade.",
                date: "2021",
              },
              {
                title: "Primeira viagem",
                text: "Fomos para o litoral sem saber o que esperar.",
                date: null,
              },
              {
                title: "O que ainda vem",
                text: "Estrada para o Sul e um cachorro no banco de trás.",
                date: null,
              },
            ],
            epilogue: "Que a gente siga colecionando dias comuns inesquecíveis.",
          })
        )
      )
    );

    const draft = await generateMagicDraft({
      occasion: casalOccasion,
      tone: casalOccasion.ai.tones[0]!,
      recipientNames: ["Ana", "Lucas"],
      answers: casalOccasion.magicDraftQuestions.map((q, idx) => ({
        questionId: q.id,
        prompt: q.prompt,
        answer: `Resposta real ${idx + 1}`,
      })),
    });

    expect(draft.intro).toBeTruthy();
    expect(draft.moments).toHaveLength(3);
    expect(draft.epilogue).toBeTruthy();

    mswServer.use(
      http.post(GOOGLE_ENDPOINT, () =>
        createGeminiJsonResponse(
          JSON.stringify({
            intro: "Abertura coesa da história de Ana e Lucas.",
            epilogue: "Fechamento emocionante para guardar para sempre.",
            transitions: [
              { momentId: "mom_1", transition: "Logo depois daquele dia..." },
              { momentId: "mom_2", transition: "E foi assim que..." },
            ],
          })
        )
      )
    );

    const arc = await generateNarrativeArc({
      occasion: casalOccasion,
      tone: casalOccasion.ai.tones[0]!,
      recipientNames: ["Ana", "Lucas"],
      moments: [
        { id: "mom_1", title: "Começo", text: "Texto 1" },
        { id: "mom_2", title: "Viagem", text: "Texto 2" },
      ],
    });

    expect(arc.intro).toBe("Abertura coesa da história de Ana e Lucas.");
    expect(arc.transitions).toHaveLength(2);
    expect(arc.transitions[0]!.momentId).toBe("mom_1");
  });
});

describe("AI quota, IP rate limit, daily budget, and usage summary", () => {
  const now = new Date("2026-12-07T15:00:00Z");

  it("hashes IPs deterministically without storing raw IP", () => {
    const h1 = hashIp("200.150.10.20", { SESSION_SECRET: "secret-a" });
    const h2 = hashIp(" 200.150.10.20 ", { SESSION_SECRET: "secret-a" });
    const h3 = hashIp("200.150.10.21", { SESSION_SECRET: "secret-a" });

    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).not.toContain("200.150");
    expect(h1).toHaveLength(64);
  });

  it("allows 1 magic draft and up to 3 rewrites in unpaid DRAFT, blocking the 4th with DRAFT_LIMIT (Review Focus #2)", async () => {
    const { db } = createInMemoryAiUsageDb();
    const ipHash = hashIp("192.0.2.10");

    // 1st magic draft allowed
    const firstMagic = await checkAiQuota(
      {
        storyId: "story_draft",
        storyStatus: "DRAFT",
        feature: "magic_draft",
        ipHash,
      },
      { db, now }
    );
    expect(firstMagic).toEqual({
      allowed: true,
      remaining: DRAFT_FREE_MAGIC_DRAFTS,
    });

    await recordAiUsage(
      {
        storyId: "story_draft",
        feature: "magic_draft",
        model: "gemini-2.5-flash",
        inputTokens: 500,
        outputTokens: 300,
        ipHash,
      },
      { db, now }
    );

    // 2nd magic draft blocked
    const secondMagic = await checkAiQuota(
      {
        storyId: "story_draft",
        storyStatus: "DRAFT",
        feature: "magic_draft",
        ipHash,
      },
      { db, now }
    );
    expect(secondMagic).toEqual({ allowed: false, reason: "DRAFT_LIMIT" });

    // Up to 3 rewrites allowed
    for (let i = 0; i < DRAFT_FREE_REWRITES; i++) {
      const check = await checkAiQuota(
        {
          storyId: "story_draft",
          storyStatus: "DRAFT",
          feature: "rewrite",
          ipHash,
        },
        { db, now }
      );
      expect(check).toEqual({
        allowed: true,
        remaining: DRAFT_FREE_REWRITES - i,
      });

      await recordAiUsage(
        {
          storyId: "story_draft",
          feature: "rewrite",
          model: "gemini-2.5-flash",
          inputTokens: 200,
          outputTokens: 150,
          ipHash,
        },
        { db, now }
      );
    }

    // 4th rewrite blocked with DRAFT_LIMIT
    const fourthRewrite = await checkAiQuota(
      {
        storyId: "story_draft",
        storyStatus: "DRAFT",
        feature: "rewrite",
        ipHash,
      },
      { db, now }
    );
    expect(fourthRewrite).toEqual({ allowed: false, reason: "DRAFT_LIMIT" });

    const summary = await getStoryAiUsageSummary("story_draft", { db });
    expect(summary.magicDraftCount).toBe(1);
    expect(summary.rewriteCount).toBe(3);
    expect(summary.arcCount).toBe(0);
    expect(summary.totalCalls).toBe(4);
    expect(summary.totalCostUsdMicros).toBeGreaterThan(0);
  });

  it("blocks a new unpaid draft from the same ipHash once IP_DAILY_FREE_LIMIT is reached", async () => {
    const ipHash = hashIp("198.51.100.7");
    const seeded: StoredAiUsage[] = Array.from(
      { length: IP_DAILY_FREE_LIMIT },
      (_, idx) => ({
        id: `seed_${idx}`,
        storyId: `other_draft_${idx}`,
        feature: "rewrite",
        model: "gemini-2.5-flash",
        inputTokens: 100,
        outputTokens: 100,
        costUsdMicros: 500,
        ipHash,
        createdAt: new Date("2026-12-07T10:00:00Z"),
      })
    );
    const { db } = createInMemoryAiUsageDb(seeded);

    const check = await checkAiQuota(
      {
        storyId: "brand_new_draft",
        storyStatus: "DRAFT",
        feature: "rewrite",
        ipHash,
      },
      { db, now }
    );
    expect(check).toEqual({ allowed: false, reason: "IP_DAILY_LIMIT" });
  });

  it("blocks any call with GLOBAL_BUDGET when daily AiUsage.costUsdMicros reaches AI_DAILY_BUDGET_USD_CENTS", async () => {
    const ipHash = hashIp("203.0.113.9");
    // Budget = 100 cents = $1.00 = 1_000_000 micros
    const { db } = createInMemoryAiUsageDb([
      {
        id: "big_1",
        storyId: "story_x",
        feature: "magic_draft",
        model: "gemini-2.5-flash",
        inputTokens: 10000,
        outputTokens: 10000,
        costUsdMicros: 1_000_000,
        ipHash: hashIp("203.0.113.1"),
        createdAt: new Date("2026-12-07T08:00:00Z"),
      },
    ]);

    const check = await checkAiQuota(
      {
        storyId: "story_paid",
        storyStatus: "PAID",
        planId: "inesquecivel",
        feature: "rewrite",
        ipHash,
      },
      { db, now, env: { AI_DAILY_BUDGET_USD_CENTS: "100" } }
    );
    expect(check).toEqual({ allowed: false, reason: "GLOBAL_BUDGET" });
  });

  it("uses plan quota instead of draft quota for PAID stories (completo = 20 rewrites, essencial = 0)", async () => {
    const ipHash = hashIp("198.51.100.42");
    // Even if this story already had 3 rewrites during DRAFT, PAID completo allows 20 total (17 remaining)
    const seeded: StoredAiUsage[] = [0, 1, 2].map((i) => ({
      id: `prev_${i}`,
      storyId: "story_paid_completo",
      feature: "rewrite",
      model: "gemini-2.5-flash",
      inputTokens: 200,
      outputTokens: 100,
      costUsdMicros: 300,
      ipHash,
      createdAt: new Date("2026-12-07T09:00:00Z"),
    }));
    const { db } = createInMemoryAiUsageDb(seeded);

    const completoCheck = await checkAiQuota(
      {
        storyId: "story_paid_completo",
        storyStatus: "PAID",
        planId: "completo",
        feature: "rewrite",
        ipHash,
      },
      { db, now }
    );
    expect(completoCheck).toEqual({ allowed: true, remaining: 17 });

    const essencialCheck = await checkAiQuota(
      {
        storyId: "story_paid_essencial",
        storyStatus: "PAID",
        planId: "essencial",
        feature: "rewrite",
        ipHash,
      },
      { db, now }
    );
    expect(essencialCheck).toEqual({ allowed: false, reason: "PLAN_LIMIT" });
  });
});
