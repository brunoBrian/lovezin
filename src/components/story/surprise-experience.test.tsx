import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { verifyStoryPin } from "@/lib/pin";
import { DRAFT_SESSION_COOKIE, signDraftToken } from "@/lib/session";
import { casalOccasion } from "@/occasions/casal";

const { cookieStore, revalidateTagMock, prismaMock, storageMock } = vi.hoisted(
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

    const revalidateTagMock = vi.fn();

    const prismaMock = {
      story: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      moment: {
        count: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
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

import { addMomentAction, updateMomentAction } from "@/actions/moments";
import { updateDraftFieldsAction } from "@/actions/story";
import { StoryCreatorShell } from "@/components/creator/story-creator-shell";
import { SurpriseExperience } from "./surprise-experience";

const FUTURE_UNLOCK_ISO = "2028-06-12T15:30:00.000Z";
const PAST_UNLOCK_ISO = "2024-06-12T15:30:00.000Z";

function buildSurpriseProps() {
  return {
    occasion: {
      id: casalOccasion.id,
      label: casalOccasion.label,
      counter: casalOccasion.counter,
      surprise: casalOccasion.surprise,
    },
    themeId: "classico" as const,
    recipientNames: ["Ana", "Lucas"],
    creatorName: "Lucas",
    dedication: "Você é a melhor parte dos meus dias.",
    intro: "Tudo começou num café de terça-feira.",
    epilogue: "Que venham todos os próximos capítulos.",
    counterStartAt: "2022-06-12T00:00:00.000Z",
    musicUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    moments: [
      {
        id: "m1",
        position: 0,
        kind: "STANDARD" as const,
        date: "Junho 2022",
        title: "Primeiro café",
        text: "Ficamos conversando até a cafeteria fechar.",
        transition: "E desde aquele dia nada mais foi igual...",
        photoUrl: null,
      },
      {
        id: "m_sealed_locked",
        position: 1,
        kind: "SEALED" as const,
        isSealedLocked: true,
        unlockAtIso: FUTURE_UNLOCK_ISO,
        date: "Junho 2028",
        title: "Carta para 2028",
        text: "SEGREDO_QUE_NAO_PODE_VAZAR",
        transition: "TRANSICAO_SECRETA",
        photoUrl: null,
      },
      {
        id: "m_sealed_open",
        position: 2,
        kind: "SEALED" as const,
        isSealedLocked: false,
        unlockAtIso: PAST_UNLOCK_ISO,
        date: "Junho 2024",
        title: "Carta já aberta",
        text: "Conteúdo revelado da carta antiga.",
        transition: null,
        photoUrl: null,
      },
    ],
    galleryPhotos: [],
  };
}

describe("SurpriseExperience 4-act flow", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("starts on Act 1 (Envelope) with envelopeCopy and hides moments and climax until opened", () => {
    render(<SurpriseExperience {...buildSurpriseProps()} />);

    expect(
      screen.getByText(casalOccasion.surprise.envelopeCopy)
    ).toBeInTheDocument();
    expect(screen.getByText("Ana & Lucas")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Romper o lacre$/i })
    ).toBeInTheDocument();

    // Moments, dedication, and climax must not be visible before opening
    expect(
      screen.queryByText("Você é a melhor parte dos meus dias.")
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Primeiro café")).not.toBeInTheDocument();
    expect(
      screen.queryByText(casalOccasion.surprise.climaxCopy)
    ).not.toBeInTheDocument();
  });

  it("navigates across all 4 acts: Envelope -> Dedicatória -> História (with SealedMomentCard) -> Clímax", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <SurpriseExperience {...buildSurpriseProps()} />
    );

    // Act 1 -> Act 2 (Dedicatória)
    await user.click(screen.getByRole("button", { name: /^Romper o lacre$/i }));
    expect(
      screen.getByText("Você é a melhor parte dos meus dias.")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Tudo começou num café de terça-feira.")
    ).toBeInTheDocument();
    // YoutubeMusicFacade must never autoplay (no iframe before click)
    expect(container.querySelector("iframe")).toBeNull();

    // Act 2 -> Act 3 (História)
    await user.click(screen.getByRole("button", { name: /Próximo/i }));
    expect(screen.getByText("Primeiro café")).toBeInTheDocument();
    expect(
      screen.getByText("E desde aquele dia nada mais foi igual...")
    ).toBeInTheDocument();

    // Locked SealedMomentCard: shows title and locked message, zero secret leak
    expect(screen.getByText("Carta para 2028")).toBeInTheDocument();
    expect(screen.getByText(/Carta lacrada — abre em/i)).toBeInTheDocument();
    expect(container.innerHTML).not.toContain("SEGREDO_QUE_NAO_PODE_VAZAR");
    expect(container.innerHTML).not.toContain("TRANSICAO_SECRETA");

    // Unlocked SealedMomentCard: shows revealed content
    expect(screen.getByText("Carta já aberta")).toBeInTheDocument();
    expect(
      screen.getByText("Conteúdo revelado da carta antiga.")
    ).toBeInTheDocument();

    // Act 3 -> Act 4 (Clímax) via keyboard ArrowRight
    await user.keyboard("{ArrowRight}");
    expect(
      screen.getByText(casalOccasion.surprise.climaxCopy)
    ).toBeInTheDocument();
    expect(
      screen.getByText("Que venham todos os próximos capítulos.")
    ).toBeInTheDocument();
    expect(screen.getByText(casalOccasion.counter.label)).toBeInTheDocument();

    // Navigate back to Act 3 via Anterior button
    await user.click(screen.getByRole("button", { name: /Anterior/i }));
    expect(screen.getByText("Primeiro café")).toBeInTheDocument();
  });

  it("botão do envelope não tem ícone de presente e volta ao texto após rever", async () => {
    // jsdom has no matchMedia/IntersectionObserver; the climax act needs both.
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      }
    );
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
    );
    const user = userEvent.setup();
    render(<SurpriseExperience {...buildSurpriseProps()} />);

    const sealButton = screen.getByRole("button", { name: "Romper o lacre" });
    expect(sealButton.querySelector("svg")).toBeNull();

    await user.click(sealButton);
    // The opening choreography completes on a timer in jsdom.
    await screen.findByTestId("story-act-1", {}, { timeout: 4000 });
    await user.keyboard("{ArrowRight}");
    await user.keyboard("{ArrowRight}");
    const replay = await screen.findByRole(
      "button",
      { name: /Rever do início|Abrir de novo como surpresa/i },
      { timeout: 4000 }
    );
    expect(screen.queryAllByText(/Feito com/)).toHaveLength(1);
    await user.click(replay);
    expect(
      await screen.findByRole(
        "button",
        { name: "Romper o lacre" },
        { timeout: 4000 }
      )
    ).toBeInTheDocument();
    expect(screen.queryAllByText(/Feito com/)).toHaveLength(0);
  });

  it("keeps YoutubeMusicFacade and its iframe mounted across Acts 2–4 without unmounting on act transitions", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <SurpriseExperience {...buildSurpriseProps()} />
    );

    // Act 1 (Envelope): music facade must NOT be mounted
    expect(
      screen.queryByRole("button", { name: /Tocar nossa música/i })
    ).not.toBeInTheDocument();
    expect(container.querySelector("iframe")).toBeNull();

    // Act 1 -> Act 2 (Dedicatória): music facade mounts, iframe mounts only on click
    await user.click(screen.getByRole("button", { name: /^Romper o lacre$/i }));
    const playBtn = screen.getByRole("button", {
      name: /Tocar nossa música/i,
    });
    await user.click(playBtn);

    const iframeAct2 = container.querySelector("iframe");
    expect(iframeAct2).not.toBeNull();

    // Act 2 -> Act 3 (História): exact same iframe node stays mounted
    await user.click(screen.getByRole("button", { name: /Próximo/i }));
    expect(screen.getByText("Primeiro café")).toBeInTheDocument();
    expect(container.querySelector("iframe")).toBe(iframeAct2);

    // Act 3 -> Act 4 (Clímax): exact same iframe node stays mounted
    await user.click(screen.getByRole("button", { name: /Próximo/i }));
    expect(
      screen.getByText(casalOccasion.surprise.climaxCopy)
    ).toBeInTheDocument();
    expect(container.querySelector("iframe")).toBe(iframeAct2);
  });
});

describe('StoryCreatorShell "Ver como presente" simulator', () => {
  it('opens SurpriseExperience simulator modal before payment when clicking "Ver como presente"', async () => {
    const user = userEvent.setup();

    render(
      <StoryCreatorShell
        mode="create"
        occasion={casalOccasion}
        initialStory={{
          id: "story_draft_preview",
          shortCode: "prev1234",
          status: "DRAFT",
          planId: null,
          editUntil: null,
          themeId: "classico",
          recipientNames: ["Ana", "Lucas"],
          creatorName: "Lucas",
          dedication: "Dedicatória do rascunho",
          intro: "Intro do rascunho",
          epilogue: "Epílogo do rascunho",
          counterStartAt: "2022-06-12T00:00:00.000Z",
          musicUrl: null,
          creatorEmail: null,
          moments: [
            {
              id: "m_draft_1",
              position: 0,
              title: "Nosso primeiro passeio",
              text: "Foi inesquecível.",
              date: "2022",
              transition: null,
              photoUrl: null,
              photoMediaId: null,
            },
          ],
          galleryPhotos: [],
        }}
      />
    );

    const previewButtons = screen.getAllByRole("button", {
      name: /Ver como presente/i,
    });
    expect(previewButtons).toHaveLength(1);
    await user.click(previewButtons[0]!);

    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByText(casalOccasion.surprise.envelopeCopy)
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: /^Romper o lacre$/i })
    ).toBeInTheDocument();

    // Opening the envelope inside the simulator reveals the dedication
    await user.click(
      within(dialog).getByRole("button", { name: /^Romper o lacre$/i })
    );
    expect(
      within(dialog).getByText("Dedicatória do rascunho")
    ).toBeInTheDocument();
  });
});

describe("PIN hashing and sealed moment server action guards", () => {
  const originalSessionSecret = process.env.SESSION_SECRET;

  beforeEach(() => {
    process.env.SESSION_SECRET = "test-session-secret-32-bytes-minimum!!";
    cookieStore.reset();
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env.SESSION_SECRET = originalSessionSecret;
  });

  it("stores only surprisePinHash (never plaintext), rejects invalid PINs, and blocks PIN on PAID essencial", async () => {
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_pin_1"));

    // Invalid PINs (too short, too long, non-numeric)
    const tooShort = await updateDraftFieldsAction("story_pin_1", {
      surprisePin: "123",
    });
    expect(tooShort.ok).toBe(false);
    if (!tooShort.ok) expect(tooShort.code).toBe("VALIDATION_ERROR");

    const tooLong = await updateDraftFieldsAction("story_pin_1", {
      surprisePin: "1234567",
    });
    expect(tooLong.ok).toBe(false);

    const nonNumeric = await updateDraftFieldsAction("story_pin_1", {
      surprisePin: "12ab",
    });
    expect(nonNumeric.ok).toBe(false);

    // Valid PIN on DRAFT -> stores scrypt hash, never plaintext
    prismaMock.story.findUnique.mockResolvedValueOnce({
      id: "story_pin_1",
      shortCode: "pin12345",
      occasionId: "casal",
      themeId: "classico",
      status: "DRAFT",
      planId: null,
      editUntil: null,
    });
    prismaMock.story.update.mockResolvedValueOnce({});

    const validRes = await updateDraftFieldsAction("story_pin_1", {
      surprisePin: "4829",
    });
    expect(validRes.ok).toBe(true);
    const updateCall = prismaMock.story.update.mock.calls[0]?.[0];
    expect(updateCall?.data).not.toHaveProperty("surprisePin");
    expect(typeof updateCall?.data?.surprisePinHash).toBe("string");
    expect(updateCall?.data?.surprisePinHash).not.toBe("4829");
    expect(verifyStoryPin("4829", updateCall?.data?.surprisePinHash)).toBe(
      true
    );

    // Clearing PIN with empty string -> sets surprisePinHash: null
    prismaMock.story.findUnique.mockResolvedValueOnce({
      id: "story_pin_1",
      shortCode: "pin12345",
      occasionId: "casal",
      themeId: "classico",
      status: "DRAFT",
      planId: null,
      editUntil: null,
    });
    prismaMock.story.update.mockResolvedValueOnce({});

    const clearRes = await updateDraftFieldsAction("story_pin_1", {
      surprisePin: "",
    });
    expect(clearRes.ok).toBe(true);
    expect(prismaMock.story.update.mock.calls[1]?.[0]?.data).toEqual({
      surprisePinHash: null,
    });

    // PAID on essencial plan -> blocks setting PIN
    prismaMock.story.findUnique.mockResolvedValueOnce({
      id: "story_pin_1",
      shortCode: "pin12345",
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      planId: "essencial",
      editUntil: null,
    });

    const blockedRes = await updateDraftFieldsAction("story_pin_1", {
      surprisePin: "4829",
    });
    expect(blockedRes.ok).toBe(false);
    if (!blockedRes.ok) expect(blockedRes.code).toBe("PLAN_LIMIT_EXCEEDED");
  });

  it("blocks kind: SEALED on PAID completo/essencial and requires valid unlockAt", async () => {
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_seal_1"));

    // Missing unlockAt for SEALED -> VALIDATION_ERROR
    prismaMock.story.findUnique.mockResolvedValueOnce({
      id: "story_seal_1",
      shortCode: "seal1234",
      occasionId: "casal",
      themeId: "classico",
      status: "DRAFT",
      planId: null,
      editUntil: null,
    });
    const missingDate = await addMomentAction("story_seal_1", {
      title: "Carta sem data",
      text: "Texto",
      kind: "SEALED",
    });
    expect(missingDate.ok).toBe(false);
    if (!missingDate.ok) expect(missingDate.code).toBe("VALIDATION_ERROR");

    // PAID on completo -> blocks SEALED
    prismaMock.story.findUnique.mockResolvedValueOnce({
      id: "story_seal_1",
      shortCode: "seal1234",
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      planId: "completo",
      editUntil: null,
    });
    prismaMock.moment.count.mockResolvedValueOnce(1);

    const blockedCompleto = await addMomentAction("story_seal_1", {
      title: "Carta bloqueada",
      text: "Texto",
      kind: "SEALED",
      unlockAt: FUTURE_UNLOCK_ISO,
    });
    expect(blockedCompleto.ok).toBe(false);
    if (!blockedCompleto.ok) {
      expect(blockedCompleto.code).toBe("PLAN_LIMIT_EXCEEDED");
    }

    // PAID on essencial -> blocks SEALED
    prismaMock.story.findUnique.mockResolvedValueOnce({
      id: "story_seal_1",
      shortCode: "seal1234",
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      planId: "essencial",
      editUntil: null,
    });
    prismaMock.moment.count.mockResolvedValueOnce(1);

    const blockedEssencial = await addMomentAction("story_seal_1", {
      title: "Carta bloqueada essencial",
      text: "Texto",
      kind: "SEALED",
      unlockAt: FUTURE_UNLOCK_ISO,
    });
    expect(blockedEssencial.ok).toBe(false);
    if (!blockedEssencial.ok) {
      expect(blockedEssencial.code).toBe("PLAN_LIMIT_EXCEEDED");
    }

    // updateMomentAction also requires unlockAt when switching to SEALED
    prismaMock.story.findUnique.mockResolvedValueOnce({
      id: "story_seal_1",
      shortCode: "seal1234",
      occasionId: "casal",
      themeId: "classico",
      status: "DRAFT",
      planId: null,
      editUntil: null,
    });
    prismaMock.moment.findFirst.mockResolvedValueOnce({
      id: "m1",
      kind: "STANDARD",
      unlockAt: null,
    });

    const invalidUpdate = await updateMomentAction("story_seal_1", "m1", {
      kind: "SEALED",
    });
    expect(invalidUpdate.ok).toBe(false);
    if (!invalidUpdate.ok) {
      expect(invalidUpdate.code).toBe("VALIDATION_ERROR");
    }
  });
});
