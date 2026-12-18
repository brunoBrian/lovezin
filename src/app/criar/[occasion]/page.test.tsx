import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { cookieStore, prismaMock } = vi.hoisted(() => {
  const cookiesMap = new Map<string, string>();
  const cookieStore = {
    map: cookiesMap,
    get: vi.fn((name: string) => {
      const value = cookiesMap.get(name);
      return value !== undefined ? { name, value } : undefined;
    }),
  };
  const prismaMock = { story: { findUnique: vi.fn() } };
  return { cookieStore, prismaMock };
});

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => cookieStore),
}));

vi.mock("@/lib/db", () => ({ prisma: prismaMock }));

vi.mock("@/lib/session", () => ({
  DRAFT_SESSION_COOKIE: "draft_session",
  verifyDraftToken: vi.fn((token: string) => token),
}));

vi.mock("@/lib/storage", () => ({
  getStorage: () => ({ getSignedReadUrl: vi.fn(async () => "https://x/y") }),
}));

vi.mock("@/components/creator/story-creator-shell", () => ({
  StoryCreatorShell: () => null,
}));

import CreateStoryPage from "./page";

function storyRow(status: "DRAFT" | "AWAITING_PAYMENT" | "PAID") {
  return {
    id: "story-1",
    shortCode: "abc123",
    occasionId: "casal",
    status,
    planId: "completo",
    editUntil: null,
    themeId: "invalid-theme",
    backgroundAnimation: null,
    recipientNames: ["Ana", "Bia"],
    creatorName: "Ana",
    dedication: "",
    intro: "",
    epilogue: "",
    counterStartAt: null,
    openAt: null,
    surprisePinHash: null,
    musicUrl: null,
    creatorEmail: "ana@example.com",
    marketingConsent: false,
    discountPercent: null,
    discountExpiresAt: null,
    moments: [],
    media: [],
  };
}

async function renderShell(): Promise<ReactElement<{ initialStory: unknown }>> {
  const page = (await CreateStoryPage({
    params: Promise.resolve({ occasion: "casal" }),
    searchParams: Promise.resolve({ promo: "TESTE" }),
  })) as ReactElement<{ children: ReactElement<{ initialStory: unknown }> }>;
  return page.props.children;
}

describe("CreateStoryPage shell key", () => {
  beforeEach(() => {
    cookieStore.map.clear();
    prismaMock.story.findUnique.mockReset();
  });

  it("keeps the same key when the session story becomes PAID, so the creator is not remounted after payment", async () => {
    cookieStore.map.set("draft_session", "story-1");

    prismaMock.story.findUnique.mockResolvedValue(
      storyRow("AWAITING_PAYMENT")
    );
    const beforePayment = await renderShell();

    prismaMock.story.findUnique.mockResolvedValue(storyRow("PAID"));
    const afterPayment = await renderShell();

    expect(beforePayment.key).toBe("story-1");
    expect(afterPayment.key).toBe(beforePayment.key);
    // A paid story is still not offered as an editable draft.
    expect(afterPayment.props.initialStory).toBeNull();
  });

  it("uses the occasion as key when there is no session story", async () => {
    const shell = await renderShell();
    expect(shell.key).toBe("casal");
  });

  it("uses the occasion as key when the session story belongs to another occasion", async () => {
    cookieStore.map.set("draft_session", "story-1");
    prismaMock.story.findUnique.mockResolvedValue({
      ...storyRow("DRAFT"),
      occasionId: "amizade",
    });
    const shell = await renderShell();
    expect(shell.key).toBe("casal");
  });
});
