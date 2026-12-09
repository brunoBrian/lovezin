import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DRAFT_SESSION_COOKIE, signDraftToken } from "@/lib/session";

const { cookieStore, revalidateTagMock, prismaMock, storageMock } = vi.hoisted(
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

    const revalidateTagMock = vi.fn();

    const prismaMock = {
      story: {
        findUnique: vi.fn(),
      },
      moment: {
        count: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      media: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        update: vi.fn(),
        deleteMany: vi.fn(),
      },
      $transaction: vi.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
    };

    const storageMock = {
      delete: vi.fn(),
    };

    return { cookieStore, revalidateTagMock, prismaMock, storageMock };
  }
);

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => cookieStore),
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
  addMomentAction,
  deleteMomentAction,
  reorderMomentsAction,
  updateMomentAction,
} from "./moments";

describe("moments server actions", () => {
  const originalSessionSecret = process.env.SESSION_SECRET;

  beforeEach(() => {
    process.env.SESSION_SECRET = "test-session-secret-32-bytes-minimum!!";
    cookieStore.reset();
    revalidateTagMock.mockReset();
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation(async (ops: Promise<unknown>[]) =>
      Promise.all(ops)
    );
  });

  afterEach(() => {
    process.env.SESSION_SECRET = originalSessionSecret;
  });

  it("adds, updates, and deletes a moment for an authorized story", async () => {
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

    prismaMock.moment.findFirst.mockResolvedValueOnce({ position: 1 });
    prismaMock.moment.create.mockResolvedValueOnce({
      id: "m_new",
      position: 2,
    });

    const added = await addMomentAction("story_1", {
      title: "Nossa primeira viagem",
      text: "Choveu os três dias mas foi perfeito.",
      date: "Julho 2023",
    });

    expect(added).toEqual({
      ok: true,
      data: { momentId: "m_new", position: 2 },
    });
    expect(prismaMock.moment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        storyId: "story_1",
        position: 2,
        title: "Nossa primeira viagem",
        text: "Choveu os três dias mas foi perfeito.",
        date: "Julho 2023",
        kind: "STANDARD",
      }),
      select: { id: true, position: true },
    });

    prismaMock.moment.findFirst.mockResolvedValueOnce({ id: "m_new" });
    prismaMock.moment.update.mockResolvedValueOnce({ id: "m_new" });

    const updated = await updateMomentAction("story_1", "m_new", {
      title: "Viagem para Ubatuba",
    });
    expect(updated).toEqual({ ok: true, data: undefined });
    expect(prismaMock.moment.update).toHaveBeenCalledWith({
      where: { id: "m_new" },
      data: { title: "Viagem para Ubatuba" },
    });

    prismaMock.moment.findFirst.mockResolvedValueOnce({ id: "m_new" });
    prismaMock.media.findMany.mockResolvedValueOnce([]);
    prismaMock.media.deleteMany.mockResolvedValueOnce({ count: 0 });
    prismaMock.moment.delete.mockResolvedValueOnce({ id: "m_new" });

    const deleted = await deleteMomentAction("story_1", "m_new");
    expect(deleted).toEqual({ ok: true, data: undefined });
    expect(prismaMock.media.deleteMany).toHaveBeenCalledWith({
      where: { momentId: "m_new", storyId: "story_1" },
    });
    expect(prismaMock.moment.delete).toHaveBeenCalledWith({
      where: { id: "m_new" },
    });
  });

  it("deletes attached Media rows inside the transaction and removes objects from storage best-effort", async () => {
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_paid"));
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_paid",
      shortCode: "paid9999",
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      planId: "essencial",
      editUntil: new Date(Date.now() + 86_400_000),
    });
    prismaMock.moment.findFirst.mockResolvedValueOnce({ id: "m_with_photo" });
    prismaMock.media.findMany.mockResolvedValueOnce([
      { id: "med_1", storageKey: "stories/story_paid/photo/1.webp" },
      { id: "med_2", storageKey: "stories/story_paid/photo/2.webp" },
    ]);
    prismaMock.media.deleteMany.mockResolvedValueOnce({ count: 2 });
    prismaMock.moment.delete.mockResolvedValueOnce({ id: "m_with_photo" });
    storageMock.delete
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("GCS transient error"));

    const result = await deleteMomentAction("story_paid", "m_with_photo");

    expect(result).toEqual({ ok: true, data: undefined });
    expect(prismaMock.media.findMany).toHaveBeenCalledWith({
      where: { momentId: "m_with_photo", storyId: "story_paid" },
      select: { id: true, storageKey: true },
    });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(prismaMock.media.deleteMany).toHaveBeenCalledWith({
      where: { momentId: "m_with_photo", storyId: "story_paid" },
    });
    expect(prismaMock.moment.delete).toHaveBeenCalledWith({
      where: { id: "m_with_photo" },
    });
    expect(storageMock.delete).toHaveBeenCalledTimes(2);
    expect(storageMock.delete).toHaveBeenCalledWith(
      "stories/story_paid/photo/1.webp"
    );
    expect(storageMock.delete).toHaveBeenCalledWith(
      "stories/story_paid/photo/2.webp"
    );
    expect(revalidateTagMock).toHaveBeenCalledWith("story:paid9999", {
      expire: 0,
    });
  });

  it("reorders [m3, m1, m2] writing position 0, 1, 2 inside a transaction", async () => {
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_paid"));
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_paid",
      shortCode: "paid9999",
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      planId: "completo",
      editUntil: null,
    });
    prismaMock.moment.findMany.mockResolvedValue([
      { id: "m1" },
      { id: "m2" },
      { id: "m3" },
    ]);
    prismaMock.moment.update.mockResolvedValue({});

    const result = await reorderMomentsAction("story_paid", ["m3", "m1", "m2"]);

    expect(result).toEqual({ ok: true, data: undefined });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(prismaMock.moment.update).toHaveBeenNthCalledWith(1, {
      where: { id: "m3" },
      data: { position: 0 },
    });
    expect(prismaMock.moment.update).toHaveBeenNthCalledWith(2, {
      where: { id: "m1" },
      data: { position: 1 },
    });
    expect(prismaMock.moment.update).toHaveBeenNthCalledWith(3, {
      where: { id: "m2" },
      data: { position: 2 },
    });
    expect(revalidateTagMock).toHaveBeenCalledWith("story:paid9999", {
      expire: 0,
    });
  });

  it("enforces maxMoments when adding a moment to a PAID story", async () => {
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_essencial"));
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_essencial",
      shortCode: "essen555",
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      planId: "essencial", // maxMoments = 5
      editUntil: new Date(Date.now() + 86_400_000),
    });
    prismaMock.moment.count.mockResolvedValueOnce(5);

    const blocked = await addMomentAction("story_essencial", {
      title: "Sexto momento",
      text: "Ultrapassa o limite do plano Essencial",
    });

    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.code).toBe("PLAN_LIMIT_EXCEEDED");
    }
    expect(prismaMock.moment.create).not.toHaveBeenCalled();
  });

  it("rejects unauthorized moment mutations", async () => {
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("wrong_story"));

    const result = await addMomentAction("story_1", {
      title: "Intruso",
      text: "Sem permissão",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("UNAUTHORIZED");
    }
  });

  it("attaches an uploaded photoMediaId when creating a moment and rejects unknown media", async () => {
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_1"));
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_1",
      slug: "nossa-historia",
      themeId: "classico",
      status: "DRAFT",
      planId: null,
      editUntil: null,
    });

    prismaMock.media.findFirst.mockResolvedValueOnce(null);
    const missing = await addMomentAction("story_1", {
      title: "Com foto inexistente",
      text: "Texto",
      photoMediaId: "media_missing",
    });
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.code).toBe("NOT_FOUND");
    }
    expect(prismaMock.moment.create).not.toHaveBeenCalled();

    prismaMock.media.findFirst.mockResolvedValueOnce({ id: "media_1" });
    prismaMock.moment.findFirst.mockResolvedValueOnce({ position: 0 });
    prismaMock.moment.create.mockResolvedValueOnce({
      id: "mom_new",
      position: 1,
    });
    prismaMock.media.update.mockResolvedValueOnce({ id: "media_1" });

    const created = await addMomentAction("story_1", {
      title: "Com foto",
      text: "Texto",
      photoMediaId: "media_1",
    });

    expect(created).toEqual({
      ok: true,
      data: { momentId: "mom_new", position: 1 },
    });
    expect(prismaMock.media.update).toHaveBeenCalledWith({
      where: { id: "media_1" },
      data: { momentId: "mom_new" },
    });
  });
});
