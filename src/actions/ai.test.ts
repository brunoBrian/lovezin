import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DRAFT_SESSION_COOKIE, signDraftToken } from "@/lib/session";
import { hashIp } from "@/lib/ai/quota";
import { mswServer } from "@/test/msw/server";

const { cookieStore, headersMap, revalidateTagMock, prismaMock } = vi.hoisted(
  () => {
    const cookiesMap = new Map<string, string>();
    const cookieStore = {
      map: cookiesMap,
      get: vi.fn((name: string) => {
        const value = cookiesMap.get(name);
        return value !== undefined ? { name, value } : undefined;
      }),
      set: vi.fn(),
      reset() {
        cookiesMap.clear();
        this.get.mockClear();
        this.set.mockClear();
      },
    };

    const headersMap = new Map<string, string>();
    const revalidateTagMock = vi.fn();

    const prismaMock = {
      story: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      moment: {
        count: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      aiUsage: {
        count: vi.fn(),
        aggregate: vi.fn(),
        create: vi.fn(),
        findMany: vi.fn(),
      },
      $transaction: vi.fn(),
    };

    return { cookieStore, headersMap, revalidateTagMock, prismaMock };
  }
);

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => cookieStore),
  headers: vi.fn(async () => ({
    get: (name: string) => headersMap.get(name.toLowerCase()) ?? null,
  })),
}));

vi.mock("next/cache", () => ({
  revalidateTag: revalidateTagMock,
}));

vi.mock("@/lib/db", () => ({
  prisma: prismaMock,
}));

import {
  generateMagicDraftAction,
  generateNarrativeArcAction,
  rewriteMomentWithAiAction,
  type MagicDraftActionState,
  type NarrativeArcActionState,
  type RewriteActionState,
} from "./ai";

const GOOGLE_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/*";

function createGeminiJsonResponse(
  payloadText: string,
  usage = { promptTokenCount: 300, candidatesTokenCount: 180 }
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

function makeFormData(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(entries)) {
    fd.set(key, value);
  }
  return fd;
}

const IDLE_REWRITE: RewriteActionState = { status: "idle" };
const IDLE_MAGIC: MagicDraftActionState = { status: "idle" };
const IDLE_ARC: NarrativeArcActionState = { status: "idle" };

describe("AI server actions", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.SESSION_SECRET = "test-session-secret-32-bytes-minimum!!";
    process.env.AI_PROVIDER = "google";
    process.env.AI_MODEL = "gemini-2.5-flash";
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-google-key-not-real";
    delete process.env.OPENAI_API_KEY;
    delete process.env.AI_DAILY_BUDGET_USD_CENTS;

    cookieStore.reset();
    headersMap.clear();
    headersMap.set("x-forwarded-for", "203.0.113.10, 10.0.0.1");
    revalidateTagMock.mockReset();
    vi.clearAllMocks();

    prismaMock.aiUsage.aggregate.mockResolvedValue({
      _sum: { costUsdMicros: 0 },
    });
    prismaMock.aiUsage.count.mockResolvedValue(0);
    prismaMock.aiUsage.create.mockResolvedValue({ id: "aiu_1" });
    prismaMock.$transaction.mockImplementation(
      async (arg: unknown) => {
        if (typeof arg === "function") {
          return (arg as (tx: typeof prismaMock) => Promise<unknown>)(
            prismaMock
          );
        }
        return Promise.all(arg as Promise<unknown>[]);
      }
    );
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("returns UNAUTHORIZED without calling AI when session cookie is missing or invalid", async () => {
    let httpCalls = 0;
    mswServer.use(
      http.post(GOOGLE_ENDPOINT, () => {
        httpCalls += 1;
        return createGeminiJsonResponse(
          JSON.stringify({ versions: ["a", "b", "c"] })
        );
      })
    );

    const rewriteRes = await rewriteMomentWithAiAction(
      IDLE_REWRITE,
      makeFormData({
        storyId: "story_1",
        text: "Nos conhecemos no aniversário da Paula.",
        toneId: "romantico",
      })
    );

    expect(rewriteRes).toMatchObject({
      status: "error",
      code: "UNAUTHORIZED",
    });

    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("other_story"));

    const magicRes = await generateMagicDraftAction(
      IDLE_MAGIC,
      makeFormData({
        storyId: "story_1",
        "magic-how-met": "Na faculdade",
        "magic-turning-point": "Primeira viagem",
        "magic-funny": "Pão de queijo no posto",
        "magic-admire": "A calma nos dias difíceis",
        "magic-future": "Viajar pelo Sul",
      })
    );

    expect(magicRes).toMatchObject({
      status: "error",
      code: "UNAUTHORIZED",
    });

    const arcRes = await generateNarrativeArcAction(
      IDLE_ARC,
      makeFormData({ storyId: "story_1" })
    );

    expect(arcRes).toMatchObject({
      status: "error",
      code: "UNAUTHORIZED",
    });
    expect(httpCalls).toBe(0);
  });

  it("returns unavailable without throwing when API key is missing or provider returns HTTP 500 (Review Focus #1)", async () => {
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_1"));
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_1",
      shortCode: "abc12345",
      occasionId: "casal",
      themeId: "classico",
      status: "DRAFT",
      planId: null,
      editUntil: null,
      recipientNames: ["Ana", "Lucas"],
      creatorName: "Lucas",
    });

    // Case 1: Missing API key
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    let httpCalls = 0;
    mswServer.use(
      http.post(GOOGLE_ENDPOINT, () => {
        httpCalls += 1;
        return createGeminiJsonResponse(
          JSON.stringify({ versions: ["a", "b", "c"] })
        );
      })
    );

    const noKeyRes = await rewriteMomentWithAiAction(
      IDLE_REWRITE,
      makeFormData({
        storyId: "story_1",
        text: "Nos conhecemos na cafeteria.",
      })
    );

    expect(noKeyRes.status).toBe("unavailable");
    if (noKeyRes.status === "unavailable") {
      expect(noKeyRes.message.length).toBeGreaterThan(0);
    }
    expect(httpCalls).toBe(0);

    // Case 2: Provider HTTP 500
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-google-key-not-real";
    mswServer.use(
      http.post(GOOGLE_ENDPOINT, () =>
        HttpResponse.json(
          { error: { code: 500, message: "Internal provider error" } },
          { status: 500 }
        )
      )
    );

    const error500Res = await rewriteMomentWithAiAction(
      IDLE_REWRITE,
      makeFormData({
        storyId: "story_1",
        text: "Nos conhecemos na cafeteria.",
      })
    );

    expect(error500Res.status).toBe("unavailable");
    if (error500Res.status === "unavailable") {
      expect(error500Res.message.length).toBeGreaterThan(0);
    }
    expect(prismaMock.aiUsage.create).not.toHaveBeenCalled();
  });

  it("returns quota_exceeded for DRAFT_LIMIT, IP_DAILY_LIMIT, and GLOBAL_BUDGET without calling provider (Review Focus #2)", async () => {
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_1"));
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_1",
      shortCode: "abc12345",
      occasionId: "casal",
      themeId: "classico",
      status: "DRAFT",
      planId: null,
      editUntil: null,
      recipientNames: ["Ana", "Lucas"],
      creatorName: "Lucas",
    });

    let httpCalls = 0;
    mswServer.use(
      http.post(GOOGLE_ENDPOINT, () => {
        httpCalls += 1;
        return createGeminiJsonResponse(
          JSON.stringify({ versions: ["a", "b", "c"] })
        );
      })
    );

    // 1. DRAFT_LIMIT (IP count = 2, draft rewrite count = 3)
    prismaMock.aiUsage.aggregate.mockResolvedValueOnce({
      _sum: { costUsdMicros: 0 },
    });
    prismaMock.aiUsage.count
      .mockResolvedValueOnce(2) // ipUsedToday
      .mockResolvedValueOnce(3); // draftUsed

    const draftLimitRes = await rewriteMomentWithAiAction(
      IDLE_REWRITE,
      makeFormData({
        storyId: "story_1",
        text: "Primeira viagem juntos.",
      })
    );
    expect(draftLimitRes).toMatchObject({
      status: "quota_exceeded",
      reason: "DRAFT_LIMIT",
    });

    // 2. IP_DAILY_LIMIT (ipUsedToday = 10)
    prismaMock.aiUsage.aggregate.mockResolvedValueOnce({
      _sum: { costUsdMicros: 0 },
    });
    prismaMock.aiUsage.count.mockResolvedValueOnce(10);

    const ipLimitRes = await rewriteMomentWithAiAction(
      IDLE_REWRITE,
      makeFormData({
        storyId: "story_1",
        text: "Primeira viagem juntos.",
      })
    );
    expect(ipLimitRes).toMatchObject({
      status: "quota_exceeded",
      reason: "IP_DAILY_LIMIT",
    });

    // 3. GLOBAL_BUDGET
    prismaMock.aiUsage.aggregate.mockResolvedValueOnce({
      _sum: { costUsdMicros: 5_000_000 },
    });

    const budgetRes = await rewriteMomentWithAiAction(
      IDLE_REWRITE,
      makeFormData({
        storyId: "story_1",
        text: "Primeira viagem juntos.",
      })
    );
    expect(budgetRes).toMatchObject({
      status: "quota_exceeded",
      reason: "GLOBAL_BUDGET",
    });

    expect(httpCalls).toBe(0);
    expect(prismaMock.aiUsage.create).not.toHaveBeenCalled();
  });

  it("rewriteMomentWithAiAction returns 3 versions, records AiUsage, and does NOT overwrite the moment in DB", async () => {
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_1"));
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_1",
      shortCode: "abc12345",
      occasionId: "casal",
      themeId: "classico",
      status: "DRAFT",
      planId: null,
      editUntil: null,
      recipientNames: ["Ana", "Lucas"],
      creatorName: "Lucas",
    });

    mswServer.use(
      http.post(GOOGLE_ENDPOINT, () =>
        createGeminiJsonResponse(
          JSON.stringify({
            versions: [
              "Versão calorosa sobre a festa da Paula.",
              "Versão poética sobre a cozinha às três da manhã.",
              "Versão direta sobre o nosso começo.",
            ],
          }),
          { promptTokenCount: 400, candidatesTokenCount: 200 }
        )
      )
    );

    const result = await rewriteMomentWithAiAction(
      IDLE_REWRITE,
      makeFormData({
        storyId: "story_1",
        momentId: "m_1",
        toneId: "romantico",
        title: "A festa da Paula",
        text: "Nos conhecemos na cozinha da Paula até 3h da manhã.",
      })
    );

    expect(result).toEqual({
      status: "success",
      versions: [
        "Versão calorosa sobre a festa da Paula.",
        "Versão poética sobre a cozinha às três da manhã.",
        "Versão direta sobre o nosso começo.",
      ],
      tone: "romantico",
      remaining: 2,
    });

    // Must NEVER overwrite the moment in DB
    expect(prismaMock.moment.update).not.toHaveBeenCalled();

    // Must record AiUsage with hashed first IP from x-forwarded-for
    expect(prismaMock.aiUsage.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        storyId: "story_1",
        feature: "rewrite",
        model: "gemini-2.5-flash",
        inputTokens: 400,
        outputTokens: 200,
        ipHash: hashIp("203.0.113.10"),
      }),
    });
  });

  it("generateMagicDraftAction persists intro, epilogue, and moments in a transaction and records AiUsage", async () => {
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_2"));
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_2",
      shortCode: "magic123",
      occasionId: "casal",
      themeId: "classico",
      status: "DRAFT",
      planId: null,
      editUntil: null,
      recipientNames: ["Ana", "Lucas"],
      creatorName: "Lucas",
    });
    prismaMock.moment.count.mockResolvedValue(0);
    prismaMock.moment.findFirst.mockResolvedValue(null);

    let momentSeq = 1;
    prismaMock.moment.create.mockImplementation(
      async ({ data }: { data: { title: string; text: string; date: string | null; position: number } }) => ({
        id: `m_gen_${momentSeq++}`,
        title: data.title,
        text: data.text,
        date: data.date,
        position: data.position,
      })
    );
    prismaMock.story.update.mockResolvedValue({ id: "story_2" });

    mswServer.use(
      http.post(GOOGLE_ENDPOINT, () =>
        createGeminiJsonResponse(
          JSON.stringify({
            intro: "Tudo começou numa tarde chuvosa perto da faculdade.",
            moments: [
              {
                title: "A cafeteria da esquina",
                text: "Fugimos da chuva e dividimos uma mesa pequena.",
                date: "Maio de 2022",
              },
              {
                title: "Primeira viagem ao litoral",
                text: "A estrada inteira cantando alto.",
                date: null,
              },
              {
                title: "Pão de queijo no posto",
                text: "Erramos o caminho e rimos até doer a barriga.",
                date: null,
              },
              {
                title: "O que ainda vamos viver",
                text: "O Sul de carro e um cachorro no banco de trás.",
                date: null,
              },
            ],
            epilogue: "Que a estrada continue sendo leve ao seu lado.",
          }),
          { promptTokenCount: 600, candidatesTokenCount: 450 }
        )
      )
    );

    const result = await generateMagicDraftAction(
      IDLE_MAGIC,
      makeFormData({
        storyId: "story_2",
        toneId: "poetico",
        "magic-how-met": "Numa cafeteria perto da faculdade, num dia de chuva",
        "magic-turning-point": "Primeira viagem ao litoral",
        "magic-funny": "Erramos o caminho e jantamos pão de queijo no posto",
        "magic-admire": "A calma nos dias difíceis",
        "magic-future": "Conhecer o Sul de carro e adotar um cachorro",
      })
    );

    expect(result.status).toBe("success");
    if (result.status === "success") {
      expect(result.intro).toBe(
        "Tudo começou numa tarde chuvosa perto da faculdade."
      );
      expect(result.epilogue).toBe(
        "Que a estrada continue sendo leve ao seu lado."
      );
      expect(result.tone).toBe("poetico");
      expect(result.remaining).toBe(0);
      expect(result.moments).toHaveLength(4);
      expect(result.moments[0]).toMatchObject({
        id: "m_gen_1",
        title: "A cafeteria da esquina",
        position: 0,
      });
    }

    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(prismaMock.story.update).toHaveBeenCalledWith({
      where: { id: "story_2" },
      data: {
        intro: "Tudo começou numa tarde chuvosa perto da faculdade.",
        epilogue: "Que a estrada continue sendo leve ao seu lado.",
      },
    });
    expect(prismaMock.moment.create).toHaveBeenCalledTimes(4);
    expect(prismaMock.aiUsage.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        storyId: "story_2",
        feature: "magic_draft",
        model: "gemini-2.5-flash",
      }),
    });
  });

  it("generateNarrativeArcAction persists intro, epilogue, valid transitions, and revalidates tag for PAID completo; blocks PAID essencial with PLAN_LIMIT", async () => {
    // 1. PAID completo -> success + ignores hallucinated momentId + revalidateTag
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_paid"));
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_paid",
      shortCode: "paid7777",
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      planId: "completo",
      editUntil: null,
      recipientNames: ["Ana", "Lucas"],
      creatorName: "Lucas",
      dedication: "Para sempre nós dois.",
      moments: [
        {
          id: "m_1",
          title: "Primeiro encontro",
          text: "Conversamos até fechar o café.",
          date: "2022",
        },
        {
          id: "m_2",
          title: "Ubatuba na chuva",
          text: "Jogamos baralho por três dias.",
          date: "2023",
        },
      ],
    });
    prismaMock.story.update.mockResolvedValue({ id: "story_paid" });
    prismaMock.moment.update.mockResolvedValue({});

    mswServer.use(
      http.post(GOOGLE_ENDPOINT, () =>
        createGeminiJsonResponse(
          JSON.stringify({
            intro: "Cada capítulo dessa história guarda um sorriso nosso.",
            epilogue: "E ainda temos muitas páginas em branco pela frente.",
            transitions: [
              {
                momentId: "m_1",
                transition: "Foi ali que o tempo começou a correr diferente.",
              },
              {
                momentId: "m_2",
                transition: "Mesmo com chuva, você fez sol.",
              },
              {
                momentId: "m_hallucinated_999",
                transition: "ID inventado pelo modelo deve ser ignorado.",
              },
            ],
          })
        )
      )
    );

    const paidResult = await generateNarrativeArcAction(
      IDLE_ARC,
      makeFormData({
        storyId: "story_paid",
        toneId: "romantico",
      })
    );

    expect(paidResult).toEqual({
      status: "success",
      intro: "Cada capítulo dessa história guarda um sorriso nosso.",
      epilogue: "E ainda temos muitas páginas em branco pela frente.",
      transitions: [
        {
          momentId: "m_1",
          transition: "Foi ali que o tempo começou a correr diferente.",
        },
        {
          momentId: "m_2",
          transition: "Mesmo com chuva, você fez sol.",
        },
      ],
      tone: "romantico",
      remaining: 4,
    });

    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(prismaMock.story.update).toHaveBeenCalledWith({
      where: { id: "story_paid" },
      data: {
        intro: "Cada capítulo dessa história guarda um sorriso nosso.",
        epilogue: "E ainda temos muitas páginas em branco pela frente.",
      },
    });
    expect(prismaMock.moment.update).toHaveBeenCalledTimes(2);
    expect(prismaMock.moment.update).toHaveBeenCalledWith({
      where: { id: "m_1" },
      data: { transition: "Foi ali que o tempo começou a correr diferente." },
    });
    expect(prismaMock.moment.update).toHaveBeenCalledWith({
      where: { id: "m_2" },
      data: { transition: "Mesmo com chuva, você fez sol." },
    });
    expect(revalidateTagMock).toHaveBeenCalledWith("story:paid7777", {
      expire: 0,
    });
    expect(prismaMock.aiUsage.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        storyId: "story_paid",
        feature: "arc",
      }),
    });

    // 2. PAID essencial -> blocks with PLAN_LIMIT without calling provider
    vi.clearAllMocks();
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_ess"));
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_ess",
      shortCode: "ess12345",
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      planId: "essencial",
      editUntil: null,
      recipientNames: ["Ana", "Lucas"],
      creatorName: "Lucas",
      dedication: "",
      moments: [
        { id: "m_a", title: "Um", text: "Texto um", date: null },
        { id: "m_b", title: "Dois", text: "Texto dois", date: null },
      ],
    });
    prismaMock.aiUsage.aggregate.mockResolvedValue({
      _sum: { costUsdMicros: 0 },
    });

    let httpCalls = 0;
    mswServer.use(
      http.post(GOOGLE_ENDPOINT, () => {
        httpCalls += 1;
        return createGeminiJsonResponse(
          JSON.stringify({ intro: "x", epilogue: "y", transitions: [] })
        );
      })
    );

    const essencialResult = await generateNarrativeArcAction(
      IDLE_ARC,
      makeFormData({ storyId: "story_ess" })
    );

    expect(essencialResult).toMatchObject({
      status: "quota_exceeded",
      reason: "PLAN_LIMIT",
    });
    expect(httpCalls).toBe(0);
    expect(revalidateTagMock).not.toHaveBeenCalled();
  });

  it("maps AiOutputValidationError to status=error without throwing or recording usage", async () => {
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_1"));
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_1",
      shortCode: "abc12345",
      occasionId: "casal",
      themeId: "classico",
      status: "DRAFT",
      planId: null,
      editUntil: null,
      recipientNames: ["Ana", "Lucas"],
      creatorName: "Lucas",
    });

    mswServer.use(
      http.post(GOOGLE_ENDPOINT, () =>
        createGeminiJsonResponse(JSON.stringify({ versions: ["apenas uma"] }))
      )
    );

    const res = await rewriteMomentWithAiAction(
      IDLE_REWRITE,
      makeFormData({
        storyId: "story_1",
        text: "Nos conhecemos no café.",
      })
    );

    expect(res).toMatchObject({
      status: "error",
      code: "AI_OUTPUT_INVALID",
    });
    expect(prismaMock.aiUsage.create).not.toHaveBeenCalled();
  });

  it("requires at least 2 moments for generateNarrativeArcAction and falls back to x-real-ip", async () => {
    headersMap.clear();
    headersMap.set("x-real-ip", "198.51.100.42");

    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_few"));
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_few",
      shortCode: "few12345",
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      planId: "completo",
      editUntil: null,
      recipientNames: ["Ana", "Lucas"],
      creatorName: "Lucas",
      dedication: "",
      moments: [
        { id: "m_only", title: "Único", text: "Só um momento", date: null },
      ],
    });

    let httpCalls = 0;
    mswServer.use(
      http.post(GOOGLE_ENDPOINT, () => {
        httpCalls += 1;
        return createGeminiJsonResponse(
          JSON.stringify({ intro: "x", epilogue: "y", transitions: [] })
        );
      })
    );

    const res = await generateNarrativeArcAction(
      IDLE_ARC,
      makeFormData({ storyId: "story_few" })
    );

    expect(res).toMatchObject({
      status: "error",
      code: "INSUFFICIENT_MOMENTS",
    });
    expect(httpCalls).toBe(0);
    expect(prismaMock.aiUsage.create).not.toHaveBeenCalled();
  });

  it("generateMagicDraftAction respects plan.maxMoments and revalidates cache when story is PAID", async () => {
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_paid_magic"));
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_paid_magic",
      shortCode: "pmagic99",
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      planId: "completo",
      editUntil: null,
      recipientNames: ["Ana", "Lucas"],
      creatorName: "Lucas",
    });
    // completo maxMoments is 30; simulate 28 existing moments -> only 2 slots left
    prismaMock.moment.count.mockResolvedValue(28);
    prismaMock.moment.findFirst.mockResolvedValue({ position: 27 });

    let seq = 1;
    prismaMock.moment.create.mockImplementation(
      async ({ data }: { data: { title: string; text: string; date: string | null; position: number } }) => ({
        id: `m_paid_${seq++}`,
        title: data.title,
        text: data.text,
        date: data.date,
        position: data.position,
      })
    );
    prismaMock.story.update.mockResolvedValue({ id: "story_paid_magic" });

    mswServer.use(
      http.post(GOOGLE_ENDPOINT, () =>
        createGeminiJsonResponse(
          JSON.stringify({
            intro: "Abertura paga.",
            moments: [
              { title: "M1", text: "T1", date: null },
              { title: "M2", text: "T2", date: null },
              { title: "M3", text: "T3", date: null },
              { title: "M4", text: "T4", date: null },
            ],
            epilogue: "Fechamento pago.",
          })
        )
      )
    );

    const res = await generateMagicDraftAction(
      IDLE_MAGIC,
      makeFormData({
        storyId: "story_paid_magic",
        answers: JSON.stringify({
          "magic-how-met": "Na faculdade",
          "magic-turning-point": "Primeira viagem",
          "magic-funny": "Pão de queijo",
          "magic-admire": "O sorriso",
          "magic-future": "Viajar o mundo",
        }),
      })
    );

    expect(res.status).toBe("success");
    if (res.status === "success") {
      expect(res.moments).toHaveLength(2);
      expect(res.moments[0]?.position).toBe(28);
      expect(res.moments[1]?.position).toBe(29);
    }
    expect(prismaMock.moment.create).toHaveBeenCalledTimes(2);
    expect(revalidateTagMock).toHaveBeenCalledWith("story:pmagic99", {
      expire: 0,
    });
  });
});
