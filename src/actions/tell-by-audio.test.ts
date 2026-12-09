import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DRAFT_SESSION_COOKIE, signDraftToken } from "@/lib/session";
import { mswServer } from "@/test/msw/server";

const { cookieStore, headersMap, revalidateTagMock, prismaMock, storageMock } =
  vi.hoisted(() => {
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
      },
      media: {
        findFirst: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      aiUsage: {
        count: vi.fn(),
        aggregate: vi.fn(),
        create: vi.fn(),
        findMany: vi.fn(),
      },
    };

    const storageMock = {
      getSignedReadUrl: vi.fn(),
      getPublicUrl: vi.fn(),
      delete: vi.fn(),
    };

    return {
      cookieStore,
      headersMap,
      revalidateTagMock,
      prismaMock,
      storageMock,
    };
  });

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

vi.mock("@/lib/storage", () => ({
  getStorage: () => storageMock,
}));

import {
  tellByAudioAction,
  type TellByAudioActionState,
} from "./tell-by-audio";

const WHISPER_ENDPOINT = "https://api.openai.com/v1/audio/transcriptions";
const GOOGLE_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/*";
const SIGNED_AUDIO_URL = "https://storage.googleapis.com/signed/narration.webm";

const IDLE_STATE: TellByAudioActionState = { status: "idle" };

function makeFormData(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(entries)) {
    fd.set(key, value);
  }
  return fd;
}

function createGeminiJsonResponse(
  payloadText: string,
  usage = { promptTokenCount: 250, candidatesTokenCount: 160 }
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

describe("tellByAudioAction", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    process.env.SESSION_SECRET = "test-session-secret-32-bytes-minimum!!";
    process.env.AI_PROVIDER = "google";
    process.env.AI_MODEL = "gemini-2.5-flash";
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-google-key-not-real";
    process.env.OPENAI_API_KEY = "test-openai-whisper-key-not-real";

    cookieStore.reset();
    headersMap.clear();
    headersMap.set("x-forwarded-for", "203.0.113.10");
    vi.clearAllMocks();

    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_1"));

    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_1",
      occasionId: "casal",
      status: "DRAFT",
      planId: null,
      editUntil: null,
      shortCode: "abc12345",
      recipientNames: ["Ana", "Lucas"],
      creatorName: "Lucas",
    });

    prismaMock.media.findFirst.mockResolvedValue({
      id: "media_audio_1",
      storyId: "story_1",
      kind: "AUDIO",
      role: "NARRATION",
      storageKey: "stories/story_1/audio/narration.webm",
      mimeType: "audio/webm",
      durationSec: 60,
    });

    prismaMock.media.update.mockResolvedValue({ id: "media_audio_1" });
    prismaMock.aiUsage.aggregate.mockResolvedValue({
      _sum: { costUsdMicros: 0 },
    });
    prismaMock.aiUsage.count.mockResolvedValue(0);
    prismaMock.aiUsage.create.mockResolvedValue({ id: "usage_1" });
    storageMock.getSignedReadUrl.mockResolvedValue(SIGNED_AUDIO_URL);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("requires explicit LGPD consent before processing audio", async () => {
    const result = await tellByAudioAction(
      IDLE_STATE,
      makeFormData({
        storyId: "story_1",
        audioMediaId: "media_audio_1",
        toneId: "romantico",
        lgpdConsent: "false",
      })
    );

    expect(result.status).toBe("error");
    if (result.status === "error") {
      expect(result.code).toBe("LGPD_CONSENT_REQUIRED");
    }
    expect(storageMock.getSignedReadUrl).not.toHaveBeenCalled();
  });

  it("blocks tell-by-audio on PAID stories below inesquecivel plan", async () => {
    prismaMock.story.findUnique.mockResolvedValueOnce({
      id: "story_1",
      occasionId: "casal",
      status: "PAID",
      planId: "completo",
      editUntil: null,
      shortCode: "abc12345",
      recipientNames: ["Ana", "Lucas"],
      creatorName: "Lucas",
    });

    const result = await tellByAudioAction(
      IDLE_STATE,
      makeFormData({
        storyId: "story_1",
        audioMediaId: "media_audio_1",
        toneId: "romantico",
        lgpdConsent: "true",
      })
    );

    expect(result.status).toBe("error");
    if (result.status === "error") {
      expect(result.code).toBe("PLAN_LIMIT_EXCEEDED");
    }
    expect(storageMock.getSignedReadUrl).not.toHaveBeenCalled();
  });

  it("returns unavailable preserving saved audio when OPENAI_API_KEY is missing", async () => {
    delete process.env.OPENAI_API_KEY;

    const result = await tellByAudioAction(
      IDLE_STATE,
      makeFormData({
        storyId: "story_1",
        audioMediaId: "media_audio_1",
        toneId: "romantico",
        lgpdConsent: "true",
      })
    );

    expect(result.status).toBe("unavailable");
    if (result.status === "unavailable") {
      expect(result.audioMediaId).toBe("media_audio_1");
      expect(result.message).toMatch(/áudio/i);
    }
    // Saved audio media must NEVER be deleted on transcription unavailability
    expect(prismaMock.media.delete).not.toHaveBeenCalled();
    expect(storageMock.delete).not.toHaveBeenCalled();
  });

  it("downloads audio, transcribes via Whisper, generates 3 narrative versions, saves Media.transcript and AiUsage", async () => {
    mswServer.use(
      http.get(SIGNED_AUDIO_URL, () => {
        return new HttpResponse(new Uint8Array([1, 2, 3, 4]), {
          status: 200,
          headers: { "Content-Type": "audio/webm" },
        });
      }),
      http.post(WHISPER_ENDPOINT, () => {
        return HttpResponse.json({
          text: "A gente se conheceu no café da esquina em julho de 2021 e nunca mais se separou.",
        });
      }),
      http.post(GOOGLE_ENDPOINT, () =>
        createGeminiJsonResponse(
          JSON.stringify({
            versions: [
              "Versão 1 calorosa sobre o café da esquina em julho de 2021.",
              "Versão 2 poética sobre aquele encontro inesquecível de julho.",
              "Versão 3 direta e sincera: nos conhecemos no café da esquina em julho de 2021.",
            ],
          })
        )
      )
    );

    const result = await tellByAudioAction(
      IDLE_STATE,
      makeFormData({
        storyId: "story_1",
        audioMediaId: "media_audio_1",
        toneId: "romantico",
        lgpdConsent: "true",
      })
    );

    expect(result.status).toBe("success");
    if (result.status === "success") {
      expect(result.audioMediaId).toBe("media_audio_1");
      expect(result.transcript).toContain("café da esquina em julho de 2021");
      expect(result.versions).toHaveLength(3);
      expect(result.tone).toBe("romantico");
    }

    expect(storageMock.getSignedReadUrl).toHaveBeenCalledWith(
      "stories/story_1/audio/narration.webm",
      300
    );
    expect(prismaMock.media.update).toHaveBeenCalledWith({
      where: { id: "media_audio_1" },
      data: {
        transcript:
          "A gente se conheceu no café da esquina em julho de 2021 e nunca mais se separou.",
      },
    });
    expect(prismaMock.aiUsage.create).toHaveBeenCalledTimes(1);
    const usageArgs = prismaMock.aiUsage.create.mock.calls[0]?.[0];
    expect(usageArgs?.data?.storyId).toBe("story_1");
    expect(usageArgs?.data?.costUsdMicros).toBeGreaterThan(0);
  });
});
