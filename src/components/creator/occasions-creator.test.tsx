import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listOccasions } from "@/occasions";
import { aniversarioOccasion } from "@/occasions/aniversario";
import { maesOccasion } from "@/occasions/maes";
import { natalOccasion } from "@/occasions/natal";
import { StoryCreatorShell, type CreatorStoryData } from "./story-creator-shell";

const {
  notFoundMock,
  cookiesMock,
  prismaMock,
  storageMock,
  mockCreateOrGetDraftAction,
  mockUpdateDraftFieldsAction,
  mockAddMomentAction,
  mockUpdateMomentAction,
  mockDeleteMomentAction,
  mockReorderMomentsAction,
  mockSendResumeLinkAction,
  mockResendEditLinkAction,
  mockCreateCheckoutPixAction,
  mockCheckPaymentStatusAction,
  mockRewriteMomentWithAiAction,
  mockGenerateMagicDraftAction,
  mockGenerateNarrativeArcAction,
} = vi.hoisted(() => ({
  notFoundMock: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  cookiesMock: vi.fn(async () => ({
    get: vi.fn(() => undefined),
  })),
  prismaMock: {
    story: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  },
  storageMock: {
    getPublicUrl: vi.fn((key: string) => `https://cdn.example.com/${key}`),
  },
  mockCreateOrGetDraftAction: vi.fn(),
  mockUpdateDraftFieldsAction: vi.fn(),
  mockAddMomentAction: vi.fn(),
  mockUpdateMomentAction: vi.fn(),
  mockDeleteMomentAction: vi.fn(),
  mockReorderMomentsAction: vi.fn(),
  mockSendResumeLinkAction: vi.fn(),
  mockResendEditLinkAction: vi.fn(),
  mockCreateCheckoutPixAction: vi.fn(),
  mockCheckPaymentStatusAction: vi.fn(),
  mockRewriteMomentWithAiAction: vi.fn(),
  mockGenerateMagicDraftAction: vi.fn(),
  mockGenerateNarrativeArcAction: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  notFound: notFoundMock,
}));

vi.mock("next/headers", () => ({
  cookies: cookiesMock,
}));

vi.mock("@/lib/db", () => ({
  prisma: prismaMock,
}));

vi.mock("@/lib/storage", () => ({
  getStorage: () => storageMock,
}));

vi.mock("@/actions/story", () => ({
  createOrGetDraftAction: (...args: unknown[]) =>
    mockCreateOrGetDraftAction(...args),
  updateDraftFieldsAction: (...args: unknown[]) =>
    mockUpdateDraftFieldsAction(...args),
  requestUploadUrlAction: vi.fn(),
  registerMediaAction: vi.fn(),
  deleteMediaAction: vi.fn(),
}));

vi.mock("@/actions/moments", () => ({
  addMomentAction: (...args: unknown[]) => mockAddMomentAction(...args),
  updateMomentAction: (...args: unknown[]) => mockUpdateMomentAction(...args),
  deleteMomentAction: (...args: unknown[]) => mockDeleteMomentAction(...args),
  reorderMomentsAction: (...args: unknown[]) =>
    mockReorderMomentsAction(...args),
}));

vi.mock("@/actions/magic-link", () => ({
  sendResumeLinkAction: (...args: unknown[]) =>
    mockSendResumeLinkAction(...args),
  resendEditLinkAction: (...args: unknown[]) =>
    mockResendEditLinkAction(...args),
}));

vi.mock("@/actions/checkout", () => ({
  createCheckoutPixAction: (...args: unknown[]) =>
    mockCreateCheckoutPixAction(...args),
  checkPaymentStatusAction: (...args: unknown[]) =>
    mockCheckPaymentStatusAction(...args),
}));

vi.mock("@/actions/ai", () => ({
  rewriteMomentWithAiAction: (...args: unknown[]) =>
    mockRewriteMomentWithAiAction(...args),
  generateMagicDraftAction: (...args: unknown[]) =>
    mockGenerateMagicDraftAction(...args),
  generateNarrativeArcAction: (...args: unknown[]) =>
    mockGenerateNarrativeArcAction(...args),
}));

import CreateStoryPage from "@/app/criar/[occasion]/page";

function buildInitialStory(
  overrides: Partial<CreatorStoryData> = {}
): CreatorStoryData {
  return {
    id: "story-1",
    shortCode: "abc12345",
    status: "DRAFT",
    planId: null,
    editUntil: null,
    themeId: "classico",
    recipientNames: [],
    creatorName: null,
    dedication: "",
    intro: null,
    epilogue: null,
    counterStartAt: null,
    musicUrl: null,
    creatorEmail: null,
    moments: [],
    galleryPhotos: [],
    ...overrides,
  };
}

describe("Occasion-driven creator coverage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateOrGetDraftAction.mockResolvedValue({
      ok: true,
      data: { storyId: "story-created", shortCode: "new12345" },
    });
    mockUpdateDraftFieldsAction.mockResolvedValue({ ok: true, data: undefined });
  });

  it("renders only 1 recipient input and hides counter date field for maes (max: 1, counter.kind: none)", async () => {
    const user = userEvent.setup();

    render(
      <StoryCreatorShell
        mode="create"
        occasion={maesOccasion}
        initialStory={buildInitialStory({ themeId: maesOccasion.defaultTheme })}
      />
    );

    await user.click(
      screen.getByRole("button", { name: /ver todos os campos/i })
    );

    const paraQuemSection = screen.getByRole("region", { name: "Para quem" });
    expect(
      within(paraQuemSection).getByLabelText(maesOccasion.fields.recipientNames.label)
    ).toBeInTheDocument();
    expect(
      within(paraQuemSection).queryByLabelText("Nome 1")
    ).not.toBeInTheDocument();
    expect(
      within(paraQuemSection).queryByLabelText("Nome 2")
    ).not.toBeInTheDocument();
    expect(
      within(paraQuemSection).queryByLabelText(maesOccasion.counter.label)
    ).not.toBeInTheDocument();
    expect(paraQuemSection.querySelector('input[type="date"]')).toBeNull();
  });

  it("starts natal with natalino theme active on preview and shows Natal moment suggestions in Step 2", async () => {
    const user = userEvent.setup();

    render(
      <StoryCreatorShell
        mode="create"
        occasion={natalOccasion}
        initialStory={null}
      />
    );

    await waitFor(() => {
      expect(mockCreateOrGetDraftAction).toHaveBeenCalledWith("natal");
    });

    const preview = screen.getByRole("complementary", {
      name: /pré-visualização ao vivo/i,
    });
    expect(preview.querySelector('[data-theme="natalino"]')).not.toBeNull();

    await user.click(screen.getByRole("button", { name: /3\.\s*momentos/i }));

    const suggestionsGroup = screen.getByRole("group", {
      name: /sugestões de momentos/i,
    });
    for (const suggestion of natalOccasion.momentSuggestions) {
      expect(
        within(suggestionsGroup).getByRole("button", { name: suggestion })
      ).toBeInTheDocument();
    }
  });

  it("renders aniversario interview question and age counter date label in Ver todos os campos", async () => {
    const user = userEvent.setup();

    render(
      <StoryCreatorShell
        mode="create"
        occasion={aniversarioOccasion}
        initialStory={buildInitialStory({
          themeId: aniversarioOccasion.defaultTheme,
        })}
      />
    );

    expect(
      screen.getByLabelText(aniversarioOccasion.interview[0]!.prompt)
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /ver todos os campos/i })
    );

    const paraQuemSection = screen.getByRole("region", { name: "Para quem" });
    const dateInput = within(paraQuemSection).getByLabelText(
      aniversarioOccasion.fields.counterDateLabel!
    );
    expect(dateInput).toHaveAttribute("type", "date");
  });

  it("calls notFound() on /criar/[occasion] for unknown slug without touching DB", async () => {
    await expect(
      CreateStoryPage({ params: Promise.resolve({ occasion: "invalido" }), searchParams: Promise.resolve({}) })
    ).rejects.toThrow("NEXT_NOT_FOUND");

    expect(notFoundMock).toHaveBeenCalledTimes(1);
    expect(prismaMock.story.findUnique).not.toHaveBeenCalled();
    expect(prismaMock.story.create).not.toHaveBeenCalled();
  });

  it.each(listOccasions())(
    "renders header, default theme, and first interview prompt for $id",
    (occasion) => {
      render(
        <StoryCreatorShell
          mode="create"
          occasion={occasion}
          initialStory={buildInitialStory({ themeId: occasion.defaultTheme })}
        />
      );

      expect(
        screen.getByRole("heading", { name: occasion.copy.recipientLabel })
      ).toBeInTheDocument();
      expect(
        screen.getByLabelText(occasion.interview[0]!.prompt)
      ).toBeInTheDocument();

      const preview = screen.getByRole("complementary", {
        name: /pré-visualização ao vivo/i,
      });
      expect(
        preview.querySelector(`[data-theme="${occasion.defaultTheme}"]`)
      ).not.toBeNull();
    }
  );
});
