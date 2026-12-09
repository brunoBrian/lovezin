import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getPinCookieName,
  hashStoryPin,
  signPinUnlockToken,
} from "@/lib/pin";
import { DRAFT_SESSION_COOKIE, signDraftToken } from "@/lib/session";
import { mswServer } from "@/test/msw/server";

const { prismaMock, storageMock, revalidatePathMock, cookieStore } = vi.hoisted(
  () => {
    const cookiesMap = new Map<string, string>();
    const cookieStore = {
      map: cookiesMap,
      get: vi.fn((name: string) => {
        const value = cookiesMap.get(name);
        return value !== undefined ? { name, value } : undefined;
      }),
      set: vi.fn((name: string, value: string) => {
        cookiesMap.set(name, value);
      }),
      reset() {
        cookiesMap.clear();
        this.get.mockClear();
        this.set.mockClear();
      },
    };

    const txMock = {
      media: {
        findFirst: vi.fn(),
        create: vi.fn(),
        delete: vi.fn(),
      },
      reaction: {
        create: vi.fn(),
        delete: vi.fn(),
      },
    };

    const prismaMock = {
      story: {
        findUnique: vi.fn(),
      },
      media: {
        findFirst: vi.fn(),
        create: vi.fn(),
        delete: vi.fn(),
      },
      reaction: {
        create: vi.fn(),
        findFirst: vi.fn(),
        delete: vi.fn(),
      },
      $transaction: vi.fn(async (cb: (tx: typeof txMock) => Promise<unknown>) =>
        cb(txMock)
      ),
      __tx: txMock,
    };

    const storageMock = {
      createUploadUrl: vi.fn(),
      getPublicUrl: vi.fn(
        (key: string) => `https://storage.googleapis.com/bucket/${key}`
      ),
      getSignedReadUrl: vi.fn(
        async (key: string, ttlSeconds: number) =>
          `https://storage.googleapis.com/signed/${key}?ttl=${ttlSeconds}`
      ),
      delete: vi.fn(async () => undefined),
    };

    const revalidatePathMock = vi.fn();

    return {
      prismaMock,
      storageMock,
      revalidatePathMock,
      cookieStore,
    };
  }
);

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => cookieStore),
}));

vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
}));

vi.mock("@/lib/db", () => ({
  prisma: prismaMock,
}));

vi.mock("@/lib/storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/storage")>();
  return {
    ...actual,
    getStorage: () => storageMock,
  };
});

import {
  deleteReactionAction,
  requestReactionAudioUploadUrlAction,
  submitReactionAction,
  type ReactionFormState,
} from "./reaction";

const INITIAL_STATE: ReactionFormState = { status: "idle", message: "" };

function makeStory(overrides: Record<string, unknown> = {}) {
  return {
    id: "story_inesq_1",
    shortCode: "inesq123",
    status: "PAID",
    planId: "inesquecivel",
    openAt: null as Date | null,
    surprisePinHash: null as string | null,
    creatorEmail: "criador@example.com",
    recipientNames: ["Ana", "Lucas"],
    ...overrides,
  };
}

describe("reaction server actions", () => {
  const originalEnv = {
    SESSION_SECRET: process.env.SESSION_SECRET,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL,
    APP_URL: process.env.APP_URL,
  };

  beforeEach(() => {
    process.env.SESSION_SECRET = "test-session-secret-32-bytes-minimum!!";
    process.env.RESEND_API_KEY = "re_test_123456789";
    process.env.RESEND_FROM_EMAIL = "Recordarme <oi@recordarme.com.br>";
    process.env.APP_URL = "https://recordarme.com.br";
    cookieStore.reset();
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env.SESSION_SECRET = originalEnv.SESSION_SECRET;
    process.env.RESEND_API_KEY = originalEnv.RESEND_API_KEY;
    process.env.RESEND_FROM_EMAIL = originalEnv.RESEND_FROM_EMAIL;
    process.env.APP_URL = originalEnv.APP_URL;
  });

  it("rejects submitReactionAction when LGPD consent is missing or false", async () => {
    const sentEmails: Array<Record<string, unknown>> = [];
    mswServer.use(
      http.post("https://api.resend.com/emails", async ({ request }) => {
        sentEmails.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ id: "email_should_not_send" });
      })
    );

    const formData = new FormData();
    formData.set("shortCode", "inesq123");
    formData.set("kind", "TEXT");
    formData.set("text", "Amei a surpresa!");
    // lgpdConsent intentionally omitted

    const res = await submitReactionAction(INITIAL_STATE, formData);

    expect(res.status).toBe("error");
    expect(res.message.toLowerCase()).toMatch(/lgpd|consentimento|privacidade/);
    expect(prismaMock.reaction.create).not.toHaveBeenCalled();
    expect(sentEmails).toHaveLength(0);
  });

  it("rejects submitReactionAction on essencial and completo plans (allowReaction === false)", async () => {
    for (const planId of ["essencial", "completo"] as const) {
      prismaMock.story.findUnique.mockResolvedValueOnce(
        makeStory({ planId })
      );

      const formData = new FormData();
      formData.set("shortCode", "inesq123");
      formData.set("kind", "TEXT");
      formData.set("text", "Que lindo!");
      formData.set("lgpdConsent", "true");

      const res = await submitReactionAction(INITIAL_STATE, formData);
      expect(res.status).toBe("error");
      expect(prismaMock.reaction.create).not.toHaveBeenCalled();
    }
  });

  it("rejects submitReactionAction when story is scheduled (future openAt) or PIN-locked without cookie", async () => {
    // 1. Future openAt
    prismaMock.story.findUnique.mockResolvedValueOnce(
      makeStory({ openAt: new Date(Date.now() + 60_000) })
    );
    const scheduledForm = new FormData();
    scheduledForm.set("shortCode", "inesq123");
    scheduledForm.set("kind", "TEXT");
    scheduledForm.set("text", "Tentativa antes da hora");
    scheduledForm.set("lgpdConsent", "true");

    const schedRes = await submitReactionAction(INITIAL_STATE, scheduledForm);
    expect(schedRes.status).toBe("error");
    expect(prismaMock.reaction.create).not.toHaveBeenCalled();

    // 2. PIN-protected without valid PIN cookie
    const pinHash = hashStoryPin("4321");
    prismaMock.story.findUnique.mockResolvedValueOnce(
      makeStory({ surprisePinHash: pinHash })
    );
    const pinForm = new FormData();
    pinForm.set("shortCode", "inesq123");
    pinForm.set("kind", "TEXT");
    pinForm.set("text", "Tentativa sem PIN");
    pinForm.set("lgpdConsent", "true");

    const pinRes = await submitReactionAction(INITIAL_STATE, pinForm);
    expect(pinRes.status).toBe("error");
    expect(prismaMock.reaction.create).not.toHaveBeenCalled();
  });

  it("saves TEXT reaction on inesquecivel story and sends 1 ReactionEmail to creator via Resend", async () => {
    const sentEmails: Array<Record<string, unknown>> = [];
    mswServer.use(
      http.post("https://api.resend.com/emails", async ({ request }) => {
        sentEmails.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ id: "email_reaction_1" });
      })
    );

    const pinHash = hashStoryPin("1234");
    cookieStore.map.set(
      getPinCookieName("inesq123"),
      signPinUnlockToken("story_inesq_1")
    );

    prismaMock.story.findUnique.mockResolvedValueOnce(
      makeStory({ surprisePinHash: pinHash })
    );
    prismaMock.reaction.create.mockResolvedValueOnce({
      id: "react_text_1",
      storyId: "story_inesq_1",
      kind: "TEXT",
      text: "Chorei de emoção, muito obrigado!",
      mediaId: null,
      createdAt: new Date("2026-06-12T18:00:00Z"),
    });

    const formData = new FormData();
    formData.set("shortCode", "inesq123");
    formData.set("kind", "TEXT");
    formData.set("text", "  Chorei de emoção, muito obrigado!  ");
    formData.set("lgpdConsent", "true");

    const res = await submitReactionAction(INITIAL_STATE, formData);

    expect(res.status).toBe("success");
    expect(res.reactionId).toBe("react_text_1");
    expect(prismaMock.reaction.create).toHaveBeenCalledWith({
      data: {
        storyId: "story_inesq_1",
        kind: "TEXT",
        text: "Chorei de emoção, muito obrigado!",
      },
      select: { id: true },
    });

    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]?.to).toEqual(["criador@example.com"]);
    expect(String(sentEmails[0]?.html)).toContain(
      "https://recordarme.com.br/editar/story_inesq_1"
    );
  });

  it("saves AUDIO reaction in a transaction, rejects invalid storageKey/duration, and never leaks raw audio URL in email", async () => {
    const sentEmails: Array<Record<string, unknown>> = [];
    mswServer.use(
      http.post("https://api.resend.com/emails", async ({ request }) => {
        sentEmails.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ id: "email_reaction_audio" });
      })
    );

    // 1. Reject traversal / wrong story storageKey
    prismaMock.story.findUnique.mockResolvedValueOnce(makeStory());
    const badKeyForm = new FormData();
    badKeyForm.set("shortCode", "inesq123");
    badKeyForm.set("kind", "AUDIO");
    badKeyForm.set("storageKey", "stories/other_story/audio/hack.webm");
    badKeyForm.set("mimeType", "audio/webm");
    badKeyForm.set("sizeBytes", "50000");
    badKeyForm.set("durationSec", "30");
    badKeyForm.set("lgpdConsent", "true");

    const badKeyRes = await submitReactionAction(INITIAL_STATE, badKeyForm);
    expect(badKeyRes.status).toBe("error");
    expect(prismaMock.$transaction).not.toHaveBeenCalled();

    // 2. Reject duration > 120s
    prismaMock.story.findUnique.mockResolvedValueOnce(makeStory());
    const longForm = new FormData();
    longForm.set("shortCode", "inesq123");
    longForm.set("kind", "AUDIO");
    longForm.set("storageKey", "stories/story_inesq_1/audio/too-long.webm");
    longForm.set("mimeType", "audio/webm");
    longForm.set("sizeBytes", "50000");
    longForm.set("durationSec", "121");
    longForm.set("lgpdConsent", "true");

    const longRes = await submitReactionAction(INITIAL_STATE, longForm);
    expect(longRes.status).toBe("error");
    expect(prismaMock.$transaction).not.toHaveBeenCalled();

    // 3. Valid audio reaction
    prismaMock.story.findUnique.mockResolvedValueOnce(makeStory());
    prismaMock.__tx.media.findFirst.mockResolvedValueOnce(null);
    prismaMock.__tx.media.create.mockResolvedValueOnce({
      id: "media_audio_1",
    });
    prismaMock.__tx.reaction.create.mockResolvedValueOnce({
      id: "react_audio_1",
    });

    const validForm = new FormData();
    validForm.set("shortCode", "inesq123");
    validForm.set("kind", "AUDIO");
    validForm.set("storageKey", "stories/story_inesq_1/audio/voice.webm");
    validForm.set("mimeType", "audio/webm;codecs=opus");
    validForm.set("sizeBytes", "120000");
    validForm.set("durationSec", "45");
    validForm.set("lgpdConsent", "true");

    const res = await submitReactionAction(INITIAL_STATE, validForm);
    expect(res.status).toBe("success");
    expect(res.reactionId).toBe("react_audio_1");
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(prismaMock.__tx.media.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        storyId: "story_inesq_1",
        kind: "AUDIO",
        role: "REACTION",
        storageKey: "stories/story_inesq_1/audio/voice.webm",
        mimeType: "audio/webm",
        sizeBytes: 120000,
        durationSec: 45,
      }),
      select: { id: true },
    });
    expect(prismaMock.__tx.reaction.create).toHaveBeenCalledWith({
      data: {
        storyId: "story_inesq_1",
        kind: "AUDIO",
        mediaId: "media_audio_1",
      },
      select: { id: true },
    });

    expect(sentEmails).toHaveLength(1);
    expect(String(sentEmails[0]?.html)).toContain(
      "https://recordarme.com.br/editar/story_inesq_1"
    );
    expect(String(sentEmails[0]?.html)).not.toContain("voice.webm");
  });

  it("rejects AUDIO reaction targeting non-audio photo/ storageKey or an already-registered audio/ storageKey", async () => {
    // 1. Reject photo/ key belonging to the same story
    prismaMock.story.findUnique.mockResolvedValueOnce(makeStory());
    const photoKeyForm = new FormData();
    photoKeyForm.set("shortCode", "inesq123");
    photoKeyForm.set("kind", "AUDIO");
    photoKeyForm.set("storageKey", "stories/story_inesq_1/photo/public-photo.jpg");
    photoKeyForm.set("mimeType", "audio/webm");
    photoKeyForm.set("sizeBytes", "50000");
    photoKeyForm.set("durationSec", "20");
    photoKeyForm.set("lgpdConsent", "true");

    const photoKeyRes = await submitReactionAction(INITIAL_STATE, photoKeyForm);
    expect(photoKeyRes.status).toBe("error");
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    expect(prismaMock.__tx.media.create).not.toHaveBeenCalled();

    // 2. Reject already-registered audio/ key owned by an existing Media record
    prismaMock.story.findUnique.mockResolvedValueOnce(makeStory());
    prismaMock.__tx.media.findFirst.mockResolvedValueOnce({
      id: "media_existing_audio",
    });

    const duplicateKeyForm = new FormData();
    duplicateKeyForm.set("shortCode", "inesq123");
    duplicateKeyForm.set("kind", "AUDIO");
    duplicateKeyForm.set(
      "storageKey",
      "stories/story_inesq_1/audio/existing-narration.webm"
    );
    duplicateKeyForm.set("mimeType", "audio/webm");
    duplicateKeyForm.set("sizeBytes", "80000");
    duplicateKeyForm.set("durationSec", "35");
    duplicateKeyForm.set("lgpdConsent", "true");

    const duplicateKeyRes = await submitReactionAction(
      INITIAL_STATE,
      duplicateKeyForm
    );
    expect(duplicateKeyRes.status).toBe("error");
    expect(prismaMock.__tx.media.findFirst).toHaveBeenCalledWith({
      where: {
        storageKey: "stories/story_inesq_1/audio/existing-narration.webm",
      },
      select: { id: true },
    });
    expect(prismaMock.__tx.media.create).not.toHaveBeenCalled();
    expect(prismaMock.__tx.reaction.create).not.toHaveBeenCalled();
  });

  it("requestReactionAudioUploadUrlAction validates PAID + allowReaction + unlocked and issues AUDIO upload URL", async () => {
    prismaMock.story.findUnique.mockResolvedValueOnce(makeStory());
    storageMock.createUploadUrl.mockResolvedValueOnce({
      uploadUrl: "https://storage.example/upload/audio",
      storageKey: "stories/story_inesq_1/audio/uuid.webm",
      requiredHeaders: { "Content-Type": "audio/webm" },
    });

    const res = await requestReactionAudioUploadUrlAction("inesq123", {
      mimeType: "audio/webm",
      sizeBytes: 80000,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.storageKey).toBe(
        "stories/story_inesq_1/audio/uuid.webm"
      );
    }
    expect(storageMock.createUploadUrl).toHaveBeenCalledWith({
      storyId: "story_inesq_1",
      kind: "AUDIO",
      mimeType: "audio/webm",
      sizeBytes: 80000,
    });
  });

  it("deleteReactionAction requires creator session, deletes Reaction + Media, and calls storage.delete", async () => {
    // 1. Without creator session cookie -> UNAUTHORIZED
    const unauth = await deleteReactionAction("story_inesq_1", "react_audio_1");
    expect(unauth).toEqual(
      expect.objectContaining({ ok: false, code: "UNAUTHORIZED" })
    );
    expect(prismaMock.$transaction).not.toHaveBeenCalled();

    // 2. With valid creator session cookie -> deletes Reaction + Media + storage.delete
    cookieStore.map.set(
      DRAFT_SESSION_COOKIE,
      signDraftToken("story_inesq_1")
    );
    prismaMock.reaction.findFirst.mockResolvedValueOnce({
      id: "react_audio_1",
      storyId: "story_inesq_1",
      media: {
        id: "media_audio_1",
        storageKey: "stories/story_inesq_1/audio/voice.webm",
      },
    });
    prismaMock.__tx.reaction.delete.mockResolvedValueOnce({
      id: "react_audio_1",
    });
    prismaMock.__tx.media.delete.mockResolvedValueOnce({
      id: "media_audio_1",
    });

    const deleted = await deleteReactionAction(
      "story_inesq_1",
      "react_audio_1"
    );
    expect(deleted).toEqual({ ok: true, data: undefined });
    expect(prismaMock.__tx.reaction.delete).toHaveBeenCalledWith({
      where: { id: "react_audio_1" },
    });
    expect(prismaMock.__tx.media.delete).toHaveBeenCalledWith({
      where: { id: "media_audio_1" },
    });
    expect(storageMock.delete).toHaveBeenCalledWith(
      "stories/story_inesq_1/audio/voice.webm"
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/editar/story_inesq_1");
  });
});
