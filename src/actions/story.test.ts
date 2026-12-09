import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DRAFT_SESSION_COOKIE, signDraftToken, verifyDraftToken } from "@/lib/session";

const {
  cookieStore,
  revalidateTagMock,
  prismaMock,
  storageMock,
} = vi.hoisted(() => {
  const cookiesMap = new Map<string, string>();
  const setCalls: Array<{ name: string; value: string; options: unknown }> = [];

  const cookieStore = {
    map: cookiesMap,
    setCalls,
    get: vi.fn((name: string) => {
      const value = cookiesMap.get(name);
      return value !== undefined ? { name, value } : undefined;
    }),
    set: vi.fn((name: string, value: string, options?: unknown) => {
      cookiesMap.set(name, value);
      setCalls.push({ name, value, options });
    }),
    reset() {
      cookiesMap.clear();
      setCalls.length = 0;
      this.get.mockClear();
      this.set.mockClear();
    },
  };

  const revalidateTagMock = vi.fn();

  const prismaMock = {
    story: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    moment: {
      findFirst: vi.fn(),
    },
    media: {
      count: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
      delete: vi.fn(),
    },
  };

  const storageMock = {
    createUploadUrl: vi.fn(),
    getPublicUrl: vi.fn(),
    getSignedReadUrl: vi.fn(),
    delete: vi.fn(),
  };

  return { cookieStore, revalidateTagMock, prismaMock, storageMock };
});

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => cookieStore),
}));

vi.mock("next/cache", () => ({
  revalidateTag: revalidateTagMock,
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
  createOrGetDraftAction,
  deleteMediaAction,
  registerMediaAction,
  requestUploadUrlAction,
  updateDraftFieldsAction,
} from "./story";

describe("story server actions", () => {
  const originalSessionSecret = process.env.SESSION_SECRET;

  beforeEach(() => {
    process.env.SESSION_SECRET = "test-session-secret-32-bytes-minimum!!";
    cookieStore.reset();
    revalidateTagMock.mockReset();
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env.SESSION_SECRET = originalSessionSecret;
  });

  describe("createOrGetDraftAction", () => {
    it("creates a new draft with a unique shortCode and sets a signed session cookie", async () => {
      prismaMock.story.create.mockImplementation(async ({ data }) => ({
        id: "story_new_1",
        shortCode: data.shortCode,
      }));

      const result = await createOrGetDraftAction("casal");

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.data.storyId).toBe("story_new_1");
      expect(result.data.shortCode).toMatch(/^[a-z0-9]{8}$/);
      expect(prismaMock.story.create).toHaveBeenCalledTimes(1);

      const savedCookie = cookieStore.map.get(DRAFT_SESSION_COOKIE);
      expect(savedCookie).toBeTruthy();
      expect(verifyDraftToken(savedCookie!)).toBe("story_new_1");
      expect(cookieStore.set).toHaveBeenCalledWith(
        DRAFT_SESSION_COOKIE,
        savedCookie,
        expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/" })
      );
    });

    it("returns the existing draft when a valid session cookie matches the same occasion", async () => {
      cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_existing"));
      prismaMock.story.findUnique.mockResolvedValue({
        id: "story_existing",
        shortCode: "abc12345",
        occasionId: "casal",
        status: "DRAFT",
      });

      const result = await createOrGetDraftAction("casal");

      expect(result).toEqual({
        ok: true,
        data: { storyId: "story_existing", shortCode: "abc12345" },
      });
      expect(prismaMock.story.create).not.toHaveBeenCalled();
    });

    it("rejects an unknown occasionId", async () => {
      const result = await createOrGetDraftAction("unknown-occasion");

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.code).toBe("VALIDATION_ERROR");
      expect(prismaMock.story.create).not.toHaveBeenCalled();
    });
  });

  describe("updateDraftFieldsAction", () => {
    it("updates valid story fields via Zod for an authorized draft session", async () => {
      cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_1"));
      prismaMock.story.findUnique.mockResolvedValue({
        id: "story_1",
        shortCode: "code1234",
        occasionId: "casal",
        themeId: "classico",
        status: "DRAFT",
        planId: null,
        editUntil: null,
      });
      prismaMock.story.update.mockResolvedValue({ id: "story_1" });

      const result = await updateDraftFieldsAction("story_1", {
        recipientNames: ["Ana", "Lucas"],
        creatorName: "Lucas",
        dedication: "Para sempre nós dois.",
        themeId: "polaroid",
      });

      expect(result).toEqual({ ok: true, data: undefined });
      expect(prismaMock.story.update).toHaveBeenCalledWith({
        where: { id: "story_1" },
        data: expect.objectContaining({
          recipientNames: ["Ana", "Lucas"],
          creatorName: "Lucas",
          dedication: "Para sempre nós dois.",
          themeId: "polaroid",
        }),
      });
      expect(revalidateTagMock).not.toHaveBeenCalled();
    });

    it("blocks editing when the session cookie does not belong to the storyId", async () => {
      cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("other_story"));

      const result = await updateDraftFieldsAction("story_1", {
        dedication: "Tentativa não autorizada",
      });

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.code).toBe("UNAUTHORIZED");
      expect(prismaMock.story.update).not.toHaveBeenCalled();
    });

    it("blocks editing a PAID story when editUntil has already expired", async () => {
      cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_paid_expired"));
      prismaMock.story.findUnique.mockResolvedValue({
        id: "story_paid_expired",
        shortCode: "paidexp1",
        occasionId: "casal",
        themeId: "classico",
        status: "PAID",
        planId: "essencial",
        editUntil: new Date(Date.now() - 60_000),
      });

      const result = await updateDraftFieldsAction("story_paid_expired", {
        dedication: "Edição tardia",
      });

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.code).toBe("EDIT_WINDOW_EXPIRED");
      expect(prismaMock.story.update).not.toHaveBeenCalled();
    });

    it("calls revalidateTag('story:' + shortCode, { expire: 0 }) when updating an editable PAID story", async () => {
      cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_paid_ok"));
      prismaMock.story.findUnique.mockResolvedValue({
        id: "story_paid_ok",
        shortCode: "paidok99",
        occasionId: "casal",
        themeId: "classico",
        status: "PAID",
        planId: "completo",
        editUntil: null,
      });
      prismaMock.story.update.mockResolvedValue({ id: "story_paid_ok" });

      const result = await updateDraftFieldsAction("story_paid_ok", {
        dedication: "Dedicatória atualizada",
      });

      expect(result).toEqual({ ok: true, data: undefined });
      expect(revalidateTagMock).toHaveBeenCalledWith("story:paidok99", {
        expire: 0,
      });
    });

    it("rejects plan-gated musicUrl when PAID story is on essencial plan", async () => {
      cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_essencial"));
      prismaMock.story.findUnique.mockResolvedValue({
        id: "story_essencial",
        shortCode: "essen123",
        occasionId: "casal",
        themeId: "classico",
        status: "PAID",
        planId: "essencial",
        editUntil: new Date(Date.now() + 86_400_000),
      });

      const result = await updateDraftFieldsAction("story_essencial", {
        musicUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      });

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.code).toBe("PLAN_LIMIT_EXCEEDED");
      expect(prismaMock.story.update).not.toHaveBeenCalled();
    });

    it("rejects non-YouTube musicUrl such as Spotify links", async () => {
      cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_1"));

      const spotifyResult = await updateDraftFieldsAction("story_1", {
        musicUrl: "https://open.spotify.com/track/123456",
      });
      expect(spotifyResult.ok).toBe(false);
      if (!spotifyResult.ok) {
        expect(spotifyResult.code).toBe("VALIDATION_ERROR");
      }
      expect(prismaMock.story.update).not.toHaveBeenCalled();
    });

    it("rejects non-HTTP(S) musicUrl schemes such as javascript: and data:", async () => {
      cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_1"));

      const jsResult = await updateDraftFieldsAction("story_1", {
        musicUrl: "javascript:alert(1)",
      });
      expect(jsResult.ok).toBe(false);
      if (!jsResult.ok) {
        expect(jsResult.code).toBe("VALIDATION_ERROR");
      }

      const dataResult = await updateDraftFieldsAction("story_1", {
        musicUrl: "data:text/html,<script>alert(1)</script>",
      });
      expect(dataResult.ok).toBe(false);
      if (!dataResult.ok) {
        expect(dataResult.code).toBe("VALIDATION_ERROR");
      }

      expect(prismaMock.story.update).not.toHaveBeenCalled();
    });

    it("rejects past or invalid openAt dates and accepts future openAt or null", async () => {
      cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_1"));
      prismaMock.story.findUnique.mockResolvedValue({
        id: "story_1",
        shortCode: "code1234",
        occasionId: "casal",
        themeId: "classico",
        status: "DRAFT",
        planId: null,
        editUntil: null,
      });
      prismaMock.story.update.mockResolvedValue({ id: "story_1" });

      const pastResult = await updateDraftFieldsAction("story_1", {
        openAt: new Date(Date.now() - 60_000).toISOString(),
      });
      expect(pastResult.ok).toBe(false);
      if (!pastResult.ok) {
        expect(pastResult.code).toBe("VALIDATION_ERROR");
      }

      const invalidResult = await updateDraftFieldsAction("story_1", {
        openAt: "not-a-valid-date",
      });
      expect(invalidResult.ok).toBe(false);
      if (!invalidResult.ok) {
        expect(invalidResult.code).toBe("VALIDATION_ERROR");
      }
      expect(prismaMock.story.update).not.toHaveBeenCalled();

      const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const futureResult = await updateDraftFieldsAction("story_1", {
        openAt: futureDate.toISOString(),
      });
      expect(futureResult).toEqual({ ok: true, data: undefined });
      expect(prismaMock.story.update).toHaveBeenCalledWith({
        where: { id: "story_1" },
        data: expect.objectContaining({
          openAt: futureDate,
          openReminderSentAt: null,
        }),
      });

      const clearResult = await updateDraftFieldsAction("story_1", {
        openAt: null,
      });
      expect(clearResult).toEqual({ ok: true, data: undefined });
      expect(prismaMock.story.update).toHaveBeenLastCalledWith({
        where: { id: "story_1" },
        data: expect.objectContaining({
          openAt: null,
          openReminderSentAt: null,
        }),
      });
    });
  });

  describe("requestUploadUrlAction & registerMediaAction & deleteMediaAction", () => {
    it("returns uploadUrl, storageKey and requiredHeaders from storage adapter", async () => {
      cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_1"));
      prismaMock.story.findUnique.mockResolvedValue({
        id: "story_1",
        shortCode: "code1234",
        occasionId: "casal",
        themeId: "classico",
        status: "DRAFT",
        planId: null,
        editUntil: null,
      });
      storageMock.createUploadUrl.mockResolvedValue({
        uploadUrl: "https://storage.googleapis.com/signed-put",
        storageKey: "stories/story_1/photo/uuid.jpg",
        requiredHeaders: {
          "Content-Type": "image/jpeg",
          "x-goog-content-length-range": "1,10485760",
        },
      });

      const result = await requestUploadUrlAction("story_1", {
        mimeType: "image/jpeg",
        sizeBytes: 2048,
        role: "GALLERY",
      });

      expect(result).toEqual({
        ok: true,
        data: {
          uploadUrl: "https://storage.googleapis.com/signed-put",
          storageKey: "stories/story_1/photo/uuid.jpg",
          requiredHeaders: {
            "Content-Type": "image/jpeg",
            "x-goog-content-length-range": "1,10485760",
          },
        },
      });
    });

    it("enforces maxPhotos when registering new media on a PAID story and revalidates when allowed", async () => {
      cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_paid"));
      prismaMock.story.findUnique.mockResolvedValue({
        id: "story_paid",
        shortCode: "short777",
        occasionId: "casal",
        themeId: "classico",
        status: "PAID",
        planId: "essencial", // maxPhotos = 10
        editUntil: new Date(Date.now() + 86_400_000),
      });

      // Already at 10 photos -> must reject
      prismaMock.media.count.mockResolvedValueOnce(10);
      const blocked = await registerMediaAction("story_paid", {
        storageKey: "stories/story_paid/photo/11.jpg",
        kind: "PHOTO",
        mimeType: "image/jpeg",
        sizeBytes: 1024,
        role: "GALLERY",
      });

      expect(blocked.ok).toBe(false);
      if (!blocked.ok) {
        expect(blocked.code).toBe("PLAN_LIMIT_EXCEEDED");
      }
      expect(prismaMock.media.create).not.toHaveBeenCalled();

      // At 9 photos -> allowed and calls revalidateTag
      prismaMock.media.count.mockResolvedValueOnce(9);
      prismaMock.media.create.mockResolvedValueOnce({ id: "media_10" });

      const allowed = await registerMediaAction("story_paid", {
        storageKey: "stories/story_paid/photo/10.jpg",
        kind: "PHOTO",
        mimeType: "image/jpeg",
        sizeBytes: 1024,
        role: "GALLERY",
      });

      expect(allowed).toEqual({ ok: true, data: { mediaId: "media_10" } });
      expect(revalidateTagMock).toHaveBeenCalledWith("story:short777", {
        expire: 0,
      });
    });

    it("deletes media belonging to the story and removes it from storage", async () => {
      cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_paid"));
      prismaMock.story.findUnique.mockResolvedValue({
        id: "story_paid",
        shortCode: "short777",
        occasionId: "casal",
        themeId: "classico",
        status: "PAID",
        planId: "completo",
        editUntil: null,
      });
      prismaMock.media.findFirst.mockResolvedValue({
        id: "media_1",
        storageKey: "stories/story_paid/photo/1.jpg",
      });
      prismaMock.media.delete.mockResolvedValue({ id: "media_1" });
      storageMock.delete.mockResolvedValue(undefined);

      const result = await deleteMediaAction("story_paid", "media_1");

      expect(result).toEqual({ ok: true, data: undefined });
      expect(prismaMock.media.delete).toHaveBeenCalledWith({
        where: { id: "media_1" },
      });
      expect(storageMock.delete).toHaveBeenCalledWith(
        "stories/story_paid/photo/1.jpg"
      );
      expect(revalidateTagMock).toHaveBeenCalledWith("story:short777", {
        expire: 0,
      });
    });

    it("rejects path traversal (..), kind/mime mismatch, and oversized files in registerMediaAction", async () => {
      cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_1"));
      prismaMock.story.findUnique.mockResolvedValue({
        id: "story_1",
        shortCode: "code1234",
        occasionId: "casal",
        themeId: "classico",
        status: "DRAFT",
        planId: null,
        editUntil: null,
      });

      const traversal = await registerMediaAction("story_1", {
        storageKey: "stories/story_1/../other_story/photo/1.jpg",
        kind: "PHOTO",
        mimeType: "image/jpeg",
        sizeBytes: 1024,
        role: "GALLERY",
      });
      expect(traversal.ok).toBe(false);
      if (!traversal.ok) expect(traversal.code).toBe("FORBIDDEN");

      const mismatch = await registerMediaAction("story_1", {
        storageKey: "stories/story_1/photo/fake.mp4",
        kind: "PHOTO",
        mimeType: "video/mp4",
        sizeBytes: 1024,
        role: "GALLERY",
      });
      expect(mismatch.ok).toBe(false);
      if (!mismatch.ok) expect(mismatch.code).toBe("VALIDATION_ERROR");

      const oversized = await registerMediaAction("story_1", {
        storageKey: "stories/story_1/photo/huge.jpg",
        kind: "PHOTO",
        mimeType: "image/jpeg",
        sizeBytes: 25 * 1024 * 1024, // > 10MB max for PHOTO
        role: "GALLERY",
      });
      expect(oversized.ok).toBe(false);
      if (!oversized.ok) expect(oversized.code).toBe("VALIDATION_ERROR");

      expect(prismaMock.media.create).not.toHaveBeenCalled();
    });

    it("rejects AUDIO/VIDEO with GALLERY role and blocks plan-gated AUDIO/VIDEO across all roles", async () => {
      cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_completo"));
      prismaMock.story.findUnique.mockResolvedValue({
        id: "story_completo",
        shortCode: "comp1234",
        occasionId: "casal",
        themeId: "classico",
        status: "PAID",
        planId: "completo", // allowAudioOrVideoMoments=false, allowReaction=false
        editUntil: null,
      });

      // GALLERY only allows PHOTO
      const galleryVideoUpload = await requestUploadUrlAction("story_completo", {
        mimeType: "video/mp4",
        sizeBytes: 2048,
        role: "GALLERY",
      });
      expect(galleryVideoUpload.ok).toBe(false);
      if (!galleryVideoUpload.ok) {
        expect(galleryVideoUpload.code).toBe("VALIDATION_ERROR");
      }

      const galleryAudioReg = await registerMediaAction("story_completo", {
        storageKey: "stories/story_completo/audio/a.mp3",
        kind: "AUDIO",
        mimeType: "audio/mpeg",
        sizeBytes: 2048,
        role: "GALLERY",
      });
      expect(galleryAudioReg.ok).toBe(false);
      if (!galleryAudioReg.ok) {
        expect(galleryAudioReg.code).toBe("VALIDATION_ERROR");
      }

      // REACTION audio blocked on completo (allowReaction=false)
      const reactionAudioUpload = await requestUploadUrlAction("story_completo", {
        mimeType: "audio/mpeg",
        sizeBytes: 2048,
        role: "REACTION",
      });
      expect(reactionAudioUpload.ok).toBe(false);
      if (!reactionAudioUpload.ok) {
        expect(reactionAudioUpload.code).toBe("PLAN_LIMIT_EXCEEDED");
      }

      const reactionAudioReg = await registerMediaAction("story_completo", {
        storageKey: "stories/story_completo/audio/react.mp3",
        kind: "AUDIO",
        mimeType: "audio/mpeg",
        sizeBytes: 2048,
        role: "REACTION",
      });
      expect(reactionAudioReg.ok).toBe(false);
      if (!reactionAudioReg.ok) {
        expect(reactionAudioReg.code).toBe("PLAN_LIMIT_EXCEEDED");
      }

      expect(storageMock.createUploadUrl).not.toHaveBeenCalled();
      expect(prismaMock.media.create).not.toHaveBeenCalled();
    });

    it("rejects AUDIO with durationSec > 120 and VIDEO with durationSec > 30 in registerMediaAction", async () => {
      cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_1"));
      prismaMock.story.findUnique.mockResolvedValue({
        id: "story_1",
        shortCode: "code1234",
        occasionId: "casal",
        themeId: "classico",
        status: "DRAFT",
        planId: null,
        editUntil: null,
      });

      const longAudio = await registerMediaAction("story_1", {
        storageKey: "stories/story_1/audio/long.mp3",
        kind: "AUDIO",
        mimeType: "audio/mpeg",
        sizeBytes: 2048,
        role: "MOMENT",
        durationSec: 121,
      });
      expect(longAudio.ok).toBe(false);
      if (!longAudio.ok) expect(longAudio.code).toBe("VALIDATION_ERROR");

      const longVideo = await registerMediaAction("story_1", {
        storageKey: "stories/story_1/video/long.mp4",
        kind: "VIDEO",
        mimeType: "video/mp4",
        sizeBytes: 4096,
        role: "MOMENT",
        durationSec: 31,
      });
      expect(longVideo.ok).toBe(false);
      if (!longVideo.ok) expect(longVideo.code).toBe("VALIDATION_ERROR");

      expect(prismaMock.media.create).not.toHaveBeenCalled();
    });

    it("rejects omitted or null durationSec for MOMENT AUDIO/VIDEO in registerMediaAction", async () => {
      cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_1"));
      prismaMock.story.findUnique.mockResolvedValue({
        id: "story_1",
        shortCode: "code1234",
        occasionId: "casal",
        themeId: "classico",
        status: "DRAFT",
        planId: null,
        editUntil: null,
      });

      const omittedAudioDuration = await registerMediaAction("story_1", {
        storageKey: "stories/story_1/audio/no-dur.mp3",
        kind: "AUDIO",
        mimeType: "audio/mpeg",
        sizeBytes: 2048,
        role: "MOMENT",
      });
      expect(omittedAudioDuration.ok).toBe(false);
      if (!omittedAudioDuration.ok) {
        expect(omittedAudioDuration.code).toBe("VALIDATION_ERROR");
      }

      const nullVideoDuration = await registerMediaAction("story_1", {
        storageKey: "stories/story_1/video/no-dur.mp4",
        kind: "VIDEO",
        mimeType: "video/mp4",
        sizeBytes: 4096,
        role: "MOMENT",
        durationSec: null,
      });
      expect(nullVideoDuration.ok).toBe(false);
      if (!nullVideoDuration.ok) {
        expect(nullVideoDuration.code).toBe("VALIDATION_ERROR");
      }

      expect(prismaMock.media.create).not.toHaveBeenCalled();
    });
  });
});
