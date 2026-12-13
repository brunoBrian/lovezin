import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getPinCookieName,
  hashStoryPin,
  signPinUnlockToken,
} from "@/lib/pin";
import { DRAFT_SESSION_COOKIE, signDraftToken } from "@/lib/session";
import { mswServer } from "@/test/msw/server";

const {
  prismaMock,
  storageMock,
  notFoundMock,
  routerMock,
  unstableCacheMock,
  unstableNoStoreMock,
  revalidatePathMock,
  cookieStore,
} = vi.hoisted(() => {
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
  const prismaMock = {
    story: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
  };
  const storageMock = {
    getPublicUrl: vi.fn(
      (key: string) => `https://storage.googleapis.com/bucket/${key}`
    ),
    getSignedReadUrl: vi.fn(
      async (key: string, ttlSeconds: number) =>
        `https://storage.googleapis.com/signed/${key}?ttl=${ttlSeconds}`
    ),
  };
  const notFoundMock = vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  });
  const routerMock = {
    refresh: vi.fn(),
  };
  const unstableCacheMock = vi.fn(
    <T extends (...args: unknown[]) => Promise<unknown>>(fn: T) => fn
  );
  const unstableNoStoreMock = vi.fn();
  const revalidatePathMock = vi.fn();
  return {
    prismaMock,
    storageMock,
    notFoundMock,
    routerMock,
    unstableCacheMock,
    unstableNoStoreMock,
    revalidatePathMock,
    cookieStore,
  };
});

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => cookieStore),
}));

vi.mock("@/lib/db", () => ({
  prisma: prismaMock,
}));

vi.mock("@/lib/storage", () => ({
  getStorage: () => storageMock,
}));

vi.mock("next/navigation", () => ({
  notFound: notFoundMock,
  useRouter: () => routerMock,
}));

vi.mock("next/cache", () => ({
  unstable_cache: unstableCacheMock,
  unstable_noStore: unstableNoStoreMock,
  revalidatePath: revalidatePathMock,
}));

import { verifyStoryPinAction } from "@/actions/pin";
import PublicStoryPage, { generateMetadata } from "./page";

describe("/h/[code] public story page", () => {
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
    prismaMock.story.updateMany.mockResolvedValue({ count: 0 });
  });

  afterEach(() => {
    process.env.SESSION_SECRET = originalEnv.SESSION_SECRET;
    process.env.RESEND_API_KEY = originalEnv.RESEND_API_KEY;
    process.env.RESEND_FROM_EMAIL = originalEnv.RESEND_FROM_EMAIL;
    process.env.APP_URL = originalEnv.APP_URL;
  });

  it("sets robots noindex/nofollow in generateMetadata and tags cache with story:[code]", async () => {
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_1",
      shortCode: "paid1234",
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      recipientNames: ["Ana", "Lucas"],
      creatorName: "Lucas",
      creatorEmail: null,
      firstOpenedAt: null,
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      surprisePinHash: null,
      openAt: null,
      dedication: "Para sempre.",
      intro: null,
      epilogue: null,
      counterStartAt: new Date("2023-06-12T00:00:00Z"),
      musicUrl: "https://youtu.be/dQw4w9WgXcQ",
      moments: [],
      media: [],
    });

    const metadata = await generateMetadata({
      params: Promise.resolve({ code: "paid1234" }),
    });

    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.title).toContain("Ana & Lucas");
    expect(unstableCacheMock).toHaveBeenCalledWith(
      expect.any(Function),
      ["public-story", "paid1234"],
      expect.objectContaining({ tags: ["story:paid1234"] })
    );
  });

  it("calls notFound() and rejects inside unstable_cache (avoiding negative caching) when story is DRAFT or missing", async () => {
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_draft",
      shortCode: "draft999",
      occasionId: "casal",
      themeId: "classico",
      status: "DRAFT",
      recipientNames: [],
      creatorName: null,
      creatorEmail: null,
      firstOpenedAt: null,
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      surprisePinHash: null,
      openAt: null,
      dedication: "",
      intro: null,
      epilogue: null,
      counterStartAt: null,
      musicUrl: null,
      moments: [],
      media: [],
    });

    await expect(
      PublicStoryPage({ params: Promise.resolve({ code: "draft999" }) })
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFoundMock).toHaveBeenCalledTimes(1);

    // Verify the callback passed to unstable_cache rejects instead of resolving to null
    const cachedFn = unstableCacheMock.mock.calls[0]?.[0] as
      | (() => Promise<unknown>)
      | undefined;
    expect(cachedFn).toBeTypeOf("function");
    await expect(cachedFn!()).rejects.toThrow("Story not published");

    // Verify generateMetadata still returns fallback title + noindex for missing story
    prismaMock.story.findUnique.mockResolvedValueOnce(null);
    const meta = await generateMetadata({
      params: Promise.resolve({ code: "missing1" }),
    });
    expect(meta.robots).toEqual({ index: false, follow: false });
    expect(meta.title).toBe("História — Recordarme");
  });

  it("renders StoryView for a PAID story with resolved photo URLs", async () => {
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_2",
      shortCode: "live5678",
      occasionId: "casal",
      themeId: "cinema",
      status: "PAID",
      recipientNames: ["Ana", "Lucas"],
      creatorName: "Lucas",
      creatorEmail: null,
      firstOpenedAt: null,
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      surprisePinHash: null,
      openAt: null,
      dedication: "Nosso filme favorito.",
      intro: null,
      epilogue: null,
      counterStartAt: new Date("2023-06-12T00:00:00Z"),
      musicUrl: "https://youtu.be/dQw4w9WgXcQ",
      moments: [
        {
          id: "m1",
          position: 0,
          kind: "STANDARD",
          unlockAt: null,
          date: "2023",
          title: "Estreia",
          text: "Noite inesquecível.",
          transition: null,
          media: [{ id: "ph1", storageKey: "stories/story_2/photo/1.jpg" }],
        },
      ],
      media: [{ id: "g1", storageKey: "stories/story_2/photo/gallery.jpg", role: "GALLERY", kind: "PHOTO" }],
    });

    const element = await PublicStoryPage({
      params: Promise.resolve({ code: "live5678" }),
    });
    render(element);

    expect(screen.getByText("Ana & Lucas")).toBeInTheDocument();
    expect(screen.getByText("Nosso filme favorito.")).toBeInTheDocument();
    expect(screen.getByText("Estreia")).toBeInTheDocument();
    expect(storageMock.getSignedReadUrl).toHaveBeenCalledWith(
      "stories/story_2/photo/1.jpg",
      604800
    );
    expect(storageMock.getSignedReadUrl).toHaveBeenCalledWith(
      "stories/story_2/photo/gallery.jpg",
      604800
    );
  });

  it("renders ScheduledWaitScreen with countdown and zero content leak when PAID story has openAt in the future", async () => {
    const futureOpenAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_scheduled",
      shortCode: "sched123",
      occasionId: "casal",
      themeId: "cinema",
      status: "PAID",
      openAt: futureOpenAt,
      surprisePinHash: null,
      creatorEmail: "criador@example.com",
      firstOpenedAt: null,
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      recipientNames: ["Ana", "Lucas"],
      creatorName: "Lucas",
      dedication: "Segredo romântico super confidencial",
      intro: "Intro secreta da história",
      epilogue: "Epílogo secreto da história",
      counterStartAt: new Date("2023-06-12T00:00:00Z"),
      musicUrl: "https://youtu.be/dQw4w9WgXcQ",
      moments: [
        {
          id: "m_secret",
          position: 0,
          kind: "STANDARD",
          unlockAt: null,
          date: "2023",
          title: "Momento secreto",
          text: "Texto confidencial que não pode vazar",
          transition: "Transição secreta",
          media: [
            {
              id: "ph_secret",
              storageKey: "stories/story_scheduled/photo/secret-moment.jpg",
            },
          ],
        },
      ],
      media: [
        {
          id: "g_secret",
          storageKey: "stories/story_scheduled/photo/secret-gallery.jpg",
        },
      ],
    });

    const metadata = await generateMetadata({
      params: Promise.resolve({ code: "sched123" }),
    });
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.title).toBe("Presente agendado | Recordarme");
    expect(String(metadata.title)).not.toContain("Ana");
    expect(String(metadata.title)).not.toContain("Lucas");

    const element = await PublicStoryPage({
      params: Promise.resolve({ code: "sched123" }),
    });
    const { container } = render(element);

    expect(unstableNoStoreMock).toHaveBeenCalled();
    expect(screen.getByTestId("counter-days")).toBeInTheDocument();
    expect(screen.getByTestId("counter-hours")).toBeInTheDocument();
    expect(screen.getByTestId("counter-minutes")).toBeInTheDocument();
    expect(screen.getByTestId("counter-seconds")).toBeInTheDocument();

    // Verify ZERO story content leaks into the rendered HTML
    const html = container.innerHTML;
    expect(html).not.toContain("Ana");
    expect(html).not.toContain("Lucas");
    expect(html).not.toContain("Segredo romântico");
    expect(html).not.toContain("Intro secreta");
    expect(html).not.toContain("Epílogo secreto");
    expect(html).not.toContain("Momento secreto");
    expect(html).not.toContain("Texto confidencial");
    expect(html).not.toContain("Transição secreta");
    expect(html).not.toContain("secret-moment.jpg");
    expect(html).not.toContain("secret-gallery.jpg");
    expect(html).not.toContain("dQw4w9WgXcQ");
    expect(storageMock.getPublicUrl).not.toHaveBeenCalled();

    // Verify the callback passed to unstable_cache rejects for locked stories so wait screen is never cached
    const cachedFn = unstableCacheMock.mock.calls[0]?.[0] as
      | (() => Promise<unknown>)
      | undefined;
    expect(cachedFn).toBeTypeOf("function");
    await expect(cachedFn!()).rejects.toThrow("Story scheduled");
  });

  it("renders StoryView normally when PAID story has openAt in the past", async () => {
    const pastOpenAt = new Date(Date.now() - 60_000);
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_unlocked",
      shortCode: "open9876",
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      openAt: pastOpenAt,
      surprisePinHash: null,
      creatorEmail: null,
      firstOpenedAt: null,
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      recipientNames: ["Carla", "Bruno"],
      creatorName: "Bruno",
      dedication: "Agora você pode ler tudo!",
      intro: null,
      epilogue: null,
      counterStartAt: null,
      musicUrl: null,
      moments: [
        {
          id: "m_open",
          position: 0,
          kind: "STANDARD",
          unlockAt: null,
          date: "2024",
          title: "Nosso encontro",
          text: "Tudo desbloqueado.",
          transition: null,
          media: [],
        },
      ],
      media: [],
    });

    const element = await PublicStoryPage({
      params: Promise.resolve({ code: "open9876" }),
    });
    render(element);

    expect(screen.getByText("Carla & Bruno")).toBeInTheDocument();
    expect(screen.getByText("Agora você pode ler tudo!")).toBeInTheDocument();
    expect(screen.getByText("Nosso encontro")).toBeInTheDocument();
    expect(screen.getByText("Tudo desbloqueado.")).toBeInTheDocument();
  });

  it("renders PinGateScreen with zero content leak and does not send first-open email when story has surprisePinHash and no valid PIN cookie", async () => {
    const sentEmails: Array<Record<string, unknown>> = [];
    mswServer.use(
      http.post("https://api.resend.com/emails", async ({ request }) => {
        sentEmails.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ id: "email_should_not_send" });
      })
    );

    const pinHash = hashStoryPin("4321");
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_pin_locked",
      shortCode: "pinlock1",
      occasionId: "casal",
      themeId: "cinema",
      status: "PAID",
      openAt: null,
      surprisePinHash: pinHash,
      creatorEmail: "criador@example.com",
      firstOpenedAt: null,
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      recipientNames: ["Marina", "Rafael"],
      creatorName: "Rafael",
      dedication: "Dedicatória ultra secreta protegida por PIN",
      intro: "Intro protegida",
      epilogue: "Epílogo protegido",
      counterStartAt: new Date("2023-06-12T00:00:00Z"),
      musicUrl: "https://youtu.be/dQw4w9WgXcQ",
      moments: [
        {
          id: "m_pin",
          position: 0,
          kind: "STANDARD",
          unlockAt: null,
          date: "2024",
          title: "Momento com PIN",
          text: "Texto privado sob PIN",
          transition: null,
          media: [
            { id: "ph_pin", storageKey: "stories/story_pin_locked/photo/p1.jpg" },
          ],
        },
      ],
      media: [
        { id: "g_pin", storageKey: "stories/story_pin_locked/photo/g1.jpg" },
      ],
    });

    const metadata = await generateMetadata({
      params: Promise.resolve({ code: "pinlock1" }),
    });
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.title).toBe("Presente protegido | Recordarme");
    expect(String(metadata.title)).not.toContain("Marina");

    const element = await PublicStoryPage({
      params: Promise.resolve({ code: "pinlock1" }),
    });
    const { container } = render(element);

    expect(unstableNoStoreMock).toHaveBeenCalled();
    expect(screen.getByLabelText(/PIN de acesso/i)).toBeInTheDocument();

    const html = container.innerHTML;
    expect(html).not.toContain("Marina");
    expect(html).not.toContain("Rafael");
    expect(html).not.toContain("Dedicatória ultra secreta");
    expect(html).not.toContain("Momento com PIN");
    expect(html).not.toContain("Texto privado sob PIN");
    expect(html).not.toContain("p1.jpg");
    expect(html).not.toContain("g1.jpg");
    expect(html).not.toContain(pinHash);
    expect(storageMock.getPublicUrl).not.toHaveBeenCalled();
    expect(storageMock.getSignedReadUrl).not.toHaveBeenCalled();
    expect(prismaMock.story.updateMany).not.toHaveBeenCalled();
    expect(sentEmails).toHaveLength(0);
  });

  it("renders StoryView with signed read URLs (never getPublicUrl) when story has surprisePinHash and valid PIN cookie", async () => {
    const pinHash = hashStoryPin("4321");
    cookieStore.map.set(
      getPinCookieName("pinopen1"),
      signPinUnlockToken("story_pin_open")
    );

    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_pin_open",
      shortCode: "pinopen1",
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      openAt: null,
      surprisePinHash: pinHash,
      creatorEmail: null,
      firstOpenedAt: new Date("2026-01-02T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      recipientNames: ["Marina", "Rafael"],
      creatorName: "Rafael",
      dedication: "Dedicatória desbloqueada com PIN",
      intro: null,
      epilogue: null,
      counterStartAt: null,
      musicUrl: null,
      moments: [
        {
          id: "m_pin_open",
          position: 0,
          kind: "STANDARD",
          unlockAt: null,
          date: "2024",
          title: "Nosso segredo",
          text: "Texto agora visível.",
          transition: null,
          media: [
            {
              id: "ph_pin_open",
              storageKey: "stories/story_pin_open/photo/p1.jpg",
            },
          ],
        },
      ],
      media: [
        {
          id: "g_pin_open",
          storageKey: "stories/story_pin_open/photo/g1.jpg",
          role: "GALLERY",
          kind: "PHOTO",
        },
      ],
    });

    const element = await PublicStoryPage({
      params: Promise.resolve({ code: "pinopen1" }),
    });
    render(element);

    expect(unstableNoStoreMock).toHaveBeenCalled();
    expect(screen.getByText("Marina & Rafael")).toBeInTheDocument();
    expect(
      screen.getByText("Dedicatória desbloqueada com PIN")
    ).toBeInTheDocument();
    expect(storageMock.getSignedReadUrl).toHaveBeenCalledWith(
      "stories/story_pin_open/photo/p1.jpg",
      3600
    );
    expect(storageMock.getSignedReadUrl).toHaveBeenCalledWith(
      "stories/story_pin_open/photo/g1.jpg",
      3600
    );
    expect(storageMock.getPublicUrl).not.toHaveBeenCalled();
  });

  it("hides text and photo of future SEALED moments and reveals past SEALED moments via getSignedReadUrl", async () => {
    const futureUnlockAt = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const pastUnlockAt = new Date(Date.now() - 2 * 60 * 60 * 1000);

    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_sealed",
      shortCode: "sealed01",
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      openAt: null,
      surprisePinHash: null,
      creatorEmail: null,
      firstOpenedAt: new Date("2026-01-02T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      recipientNames: ["Clara", "Pedro"],
      creatorName: "Pedro",
      dedication: "Cartas no tempo.",
      intro: null,
      epilogue: null,
      counterStartAt: null,
      musicUrl: null,
      moments: [
        {
          id: "m_sealed_locked",
          position: 0,
          kind: "SEALED",
          unlockAt: futureUnlockAt,
          date: "2027",
          title: "Carta para o nosso aniversário",
          text: "Conteúdo secreto da carta ainda lacrada",
          transition: "Transição secreta da carta",
          media: [
            {
              id: "ph_sealed_locked",
              storageKey: "stories/story_sealed/photo/locked-letter.jpg",
            },
          ],
        },
        {
          id: "m_sealed_open",
          position: 1,
          kind: "SEALED",
          unlockAt: pastUnlockAt,
          date: "2025",
          title: "Carta já revelada",
          text: "Texto da carta que já abriu!",
          transition: null,
          media: [
            {
              id: "ph_sealed_open",
              storageKey: "stories/story_sealed/photo/opened-letter.jpg",
            },
          ],
        },
      ],
      media: [],
    });

    const element = await PublicStoryPage({
      params: Promise.resolve({ code: "sealed01" }),
    });
    const { container } = render(element);

    expect(unstableNoStoreMock).toHaveBeenCalled();

    // Locked sealed moment: card shown, text & photo omitted
    expect(
      screen.getByText("Carta para o nosso aniversário")
    ).toBeInTheDocument();
    expect(screen.getByText(/Carta lacrada/i)).toBeInTheDocument();
    const html = container.innerHTML;
    expect(html).not.toContain("Conteúdo secreto da carta ainda lacrada");
    expect(html).not.toContain("Transição secreta da carta");
    expect(html).not.toContain("locked-letter.jpg");

    // Unlocked sealed moment: text shown, photo loaded via signed read URL
    expect(screen.getByText("Carta já revelada")).toBeInTheDocument();
    expect(
      screen.getByText("Texto da carta que já abriu!")
    ).toBeInTheDocument();
    expect(storageMock.getSignedReadUrl).toHaveBeenCalledWith(
      "stories/story_sealed/photo/opened-letter.jpg",
      3600
    );
    expect(storageMock.getSignedReadUrl).not.toHaveBeenCalledWith(
      "stories/story_sealed/photo/locked-letter.jpg",
      expect.anything()
    );
    expect(storageMock.getPublicUrl).not.toHaveBeenCalledWith(
      "stories/story_sealed/photo/opened-letter.jpg"
    );
  });

  it("records firstOpenedAt atomically and sends first-open email once for visitor, but skips creator and repeat visits", async () => {
    const sentEmails: Array<Record<string, unknown>> = [];
    mswServer.use(
      http.post("https://api.resend.com/emails", async ({ request }) => {
        sentEmails.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ id: "email_opened_1" });
      })
    );

    const originalUpdatedAt = new Date("2026-03-10T10:00:00Z");
    const baseStory = {
      id: "story_first_open",
      shortCode: "first001",
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      openAt: null,
      surprisePinHash: null,
      creatorEmail: "criador@example.com",
      firstOpenedAt: null as Date | null,
      updatedAt: originalUpdatedAt,
      recipientNames: ["Julia", "Mateus"],
      creatorName: "Mateus",
      dedication: "Surpresa!",
      intro: null,
      epilogue: null,
      counterStartAt: null,
      musicUrl: null,
      moments: [],
      media: [],
    };

    // 1. Creator visit (with valid DRAFT_SESSION_COOKIE) -> no updateMany, no email
    cookieStore.map.set(
      DRAFT_SESSION_COOKIE,
      signDraftToken("story_first_open")
    );
    prismaMock.story.findUnique.mockResolvedValueOnce(baseStory);

    await PublicStoryPage({ params: Promise.resolve({ code: "first001" }) });
    expect(prismaMock.story.updateMany).not.toHaveBeenCalled();
    expect(sentEmails).toHaveLength(0);

    // 2. First visitor visit (no creator cookie) -> atomic updateMany + 1 email
    cookieStore.reset();
    prismaMock.story.findUnique.mockResolvedValueOnce(baseStory);
    prismaMock.story.updateMany.mockResolvedValueOnce({ count: 1 });

    await PublicStoryPage({ params: Promise.resolve({ code: "first001" }) });
    expect(prismaMock.story.updateMany).toHaveBeenCalledWith({
      where: {
        id: "story_first_open",
        firstOpenedAt: null,
        status: "PAID",
      },
      data: {
        firstOpenedAt: expect.any(Date),
        updatedAt: originalUpdatedAt,
      },
    });
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]?.to).toEqual(["criador@example.com"]);
    expect(String(sentEmails[0]?.subject)).toContain("❤️");
    expect(String(sentEmails[0]?.subject).toLowerCase()).toContain(
      "aberto agora"
    );

    // 3. Second visitor visit (firstOpenedAt already claimed -> updateMany count 0 or non-null) -> no second email
    prismaMock.story.findUnique.mockResolvedValueOnce({
      ...baseStory,
      firstOpenedAt: new Date("2026-03-11T12:00:00Z"),
    });

    await PublicStoryPage({ params: Promise.resolve({ code: "first001" }) });
    expect(sentEmails).toHaveLength(1);
  });

  it("verifyStoryPinAction rejects wrong PIN with neutral error and sets httpOnly cookie on valid PIN", async () => {
    const pinHash = hashStoryPin("9876");
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_action_pin",
      shortCode: "actpin12",
      status: "PAID",
      surprisePinHash: pinHash,
    });

    const wrongForm = new FormData();
    wrongForm.set("shortCode", "actpin12");
    wrongForm.set("pin", "0000");

    const wrongResult = await verifyStoryPinAction(
      { status: "idle", message: "" },
      wrongForm
    );
    expect(wrongResult).toEqual({
      status: "error",
      message: "PIN incorreto. Tente novamente.",
    });
    expect(cookieStore.set).not.toHaveBeenCalled();

    const validForm = new FormData();
    validForm.set("shortCode", "actpin12");
    validForm.set("pin", "9876");

    const validResult = await verifyStoryPinAction(
      { status: "idle", message: "" },
      validForm
    );
    expect(validResult).toEqual({ status: "unlocked", message: "" });
    expect(cookieStore.set).toHaveBeenCalledWith(
      getPinCookieName("actpin12"),
      expect.any(String),
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        maxAge: 86400,
      })
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/h/actpin12");
  });

  it("renders SurpriseExperience (Act 1 Envelope) for PAID completo plan and StoryView directly for PAID essencial plan", async () => {
    const baseStory = {
      id: "story_plan_mode",
      shortCode: "surp1234",
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      openAt: null,
      surprisePinHash: null,
      creatorEmail: null,
      firstOpenedAt: new Date("2026-01-02T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      recipientNames: ["Sofia", "Diego"],
      creatorName: "Diego",
      dedication: "Dedicatória especial de teste.",
      intro: null,
      epilogue: null,
      counterStartAt: null,
      musicUrl: null,
      moments: [
        {
          id: "m_surp",
          position: 0,
          kind: "STANDARD",
          unlockAt: null,
          date: "2024",
          title: "Momento da surpresa",
          text: "Texto do momento.",
          transition: null,
          media: [],
        },
      ],
      media: [],
    };

    // 1. Completo plan -> SurpriseExperience (starts at Envelope, hides moment)
    prismaMock.story.findUnique.mockResolvedValueOnce({
      ...baseStory,
      planId: "completo",
    });

    const completoEl = await PublicStoryPage({
      params: Promise.resolve({ code: "surp1234" }),
    });
    const { unmount } = render(completoEl);

    expect(
      await screen.findByRole("button", { name: /^Romper o lacre$/i })
    ).toBeInTheDocument();
    expect(screen.queryByText("Momento da surpresa")).not.toBeInTheDocument();
    unmount();

    // 2. Essencial plan -> StoryView directly (shows moment immediately, no envelope button)
    prismaMock.story.findUnique.mockResolvedValueOnce({
      ...baseStory,
      id: "story_essencial_mode",
      shortCode: "ess12345",
      planId: "essencial",
    });

    const essencialEl = await PublicStoryPage({
      params: Promise.resolve({ code: "ess12345" }),
    });
    render(essencialEl);

    expect(screen.getByText("Momento da surpresa")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Romper o lacre$/i })
    ).not.toBeInTheDocument();
  });

  it("renders private ReactionForm in Act 4 only for inesquecivel plan and never renders submitted reactions on /h/[code]", async () => {
    const user = userEvent.setup();

    const makeStoryWithPlan = (planId: string, shortCode: string) => ({
      id: `story_${planId}`,
      shortCode,
      planId,
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      openAt: null,
      surprisePinHash: null,
      creatorEmail: null,
      firstOpenedAt: new Date("2026-01-02T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      recipientNames: ["Lara", "Caio"],
      creatorName: "Caio",
      dedication: "Com todo amor.",
      intro: null,
      epilogue: "Para sempre nós.",
      counterStartAt: null,
      musicUrl: null,
      moments: [],
      media: [],
      // Even if a mock returned reactions, /h/[code] must NEVER render them
      reactions: [
        {
          id: "r_secret_1",
          kind: "TEXT",
          text: "REACAO_PRIVADA_QUE_NUNCA_PODE_APARECER_NO_HTML",
          createdAt: new Date("2026-01-03T00:00:00Z"),
        },
      ],
    });

    // 1. Inesquecível -> ReactionForm appears at Act 4 (Clímax), submitted reactions never appear
    prismaMock.story.findUnique.mockResolvedValueOnce(
      makeStoryWithPlan("inesquecivel", "inesq999")
    );

    const inesqEl = await PublicStoryPage({
      params: Promise.resolve({ code: "inesq999" }),
    });
    const { container: inesqContainer, unmount } = render(inesqEl);

    // Jump to Act 4 (Clímax)
    const act4Btn = await screen.findByRole("button", {
      name: /Ir para ato 4: Clímax/i,
    });
    await user.click(act4Btn);

    expect(
      screen.getByRole("button", { name: /Enviar reação privada/i })
    ).toBeInTheDocument();
    expect(inesqContainer.innerHTML).not.toContain(
      "REACAO_PRIVADA_QUE_NUNCA_PODE_APARECER_NO_HTML"
    );
    unmount();

    // 2. Completo -> ReactionForm is NOT rendered even in Act 4
    prismaMock.story.findUnique.mockResolvedValueOnce(
      makeStoryWithPlan("completo", "comp9999")
    );

    const compEl = await PublicStoryPage({
      params: Promise.resolve({ code: "comp9999" }),
    });
    const { container: compContainer } = render(compEl);

    const compAct4Btn = await screen.findByRole("button", {
      name: /Ir para ato 4: Clímax/i,
    });
    await user.click(compAct4Btn);

    expect(
      screen.queryByRole("button", { name: /Enviar reação privada/i })
    ).not.toBeInTheDocument();
    expect(compContainer.innerHTML).not.toContain(
      "REACAO_PRIVADA_QUE_NUNCA_PODE_APARECER_NO_HTML"
    );
  });
});
