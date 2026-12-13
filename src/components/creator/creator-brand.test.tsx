import { render, screen } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { casalOccasion } from "@/occasions/casal";
import { StoryCreatorShell } from "./story-creator-shell";


const mockAddMomentAction = vi.fn();
const mockUpdateMomentAction = vi.fn();
const mockDeleteMomentAction = vi.fn();
const mockReorderMomentsAction = vi.fn();

vi.mock("@/actions/moments", () => ({
  addMomentAction: (...args: unknown[]) => mockAddMomentAction(...args),
  updateMomentAction: (...args: unknown[]) => mockUpdateMomentAction(...args),
  deleteMomentAction: (...args: unknown[]) => mockDeleteMomentAction(...args),
  reorderMomentsAction: (...args: unknown[]) =>
    mockReorderMomentsAction(...args),
}));

const mockCreateOrGetDraftAction = vi.fn();
const mockUpdateDraftFieldsAction = vi.fn();
const mockRequestUploadUrlAction = vi.fn();
const mockRegisterMediaAction = vi.fn();
const mockDeleteMediaAction = vi.fn();

vi.mock("@/actions/story", () => ({
  createOrGetDraftAction: (...args: unknown[]) =>
    mockCreateOrGetDraftAction(...args),
  updateDraftFieldsAction: (...args: unknown[]) =>
    mockUpdateDraftFieldsAction(...args),
  requestUploadUrlAction: (...args: unknown[]) =>
    mockRequestUploadUrlAction(...args),
  registerMediaAction: (...args: unknown[]) => mockRegisterMediaAction(...args),
  deleteMediaAction: (...args: unknown[]) => mockDeleteMediaAction(...args),
}));

const mockCreateCheckoutPixAction = vi.fn();
const mockCheckPaymentStatusAction = vi.fn();

vi.mock("@/actions/checkout", () => ({
  createCheckoutPixAction: (...args: unknown[]) =>
    mockCreateCheckoutPixAction(...args),
  checkPaymentStatusAction: (...args: unknown[]) =>
    mockCheckPaymentStatusAction(...args),
}));

const mockSendResumeLinkAction = vi.fn();
const mockResendEditLinkAction = vi.fn();

vi.mock("@/actions/magic-link", () => ({
  sendResumeLinkAction: (...args: unknown[]) =>
    mockSendResumeLinkAction(...args),
  resendEditLinkAction: (...args: unknown[]) =>
    mockResendEditLinkAction(...args),
}));


function renderShell() {
  return render(
    <StoryCreatorShell mode="create" occasion={casalOccasion} initialStory={null} />
  );
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return full.endsWith(".tsx") && !full.endsWith(".test.tsx") ? [full] : [];
  });
}

describe("creator brand", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateDraftFieldsAction.mockResolvedValue({ ok: true, data: undefined });
    mockCreateOrGetDraftAction.mockResolvedValue({
      ok: true,
      data: { storyId: "story-new", shortCode: "new12345" },
    });
  });

  it("links the brand to the home page", () => {
    renderShell();
    const link = screen
      .getAllByRole("link", { name: /recordarme/i })
      .find((el) => el.getAttribute("href") === "/");
    expect(link).toBeDefined();
    if (!link) return;
    expect(link.querySelector('[data-testid="brand-seal-disc"]')).not.toBeNull();
  });

  it("uses the brand font on the creator title", () => {
    renderShell();
    expect(screen.getByRole("heading", {
        level: 1,
        name: casalOccasion.copy.recipientLabel,
      }).className).toContain(
      "--font-brand"
    );
  });

  it("no step uses the classico display font", () => {
    const hits = sourceFiles(join(process.cwd(), "src/components/creator")).filter(
      (file) => readFileSync(file, "utf8").includes("font-display-classico")
    );
    expect(hits).toEqual([]);
  });

  it("highlights are brand, not amber", async () => {
    renderShell();
    const [preview] = screen.getAllByRole("button", { name: /ver como presente/i });
    if (!preview) throw new Error("botão Ver como presente não encontrado");
    expect(preview.className).not.toMatch(/amber-/);
    expect(preview.className).toContain("text-brand");

    const magic = await screen.findByRole("button", {
      name: /prefiro gerar com rascunho mágico/i,
    });
    expect(magic.className).not.toMatch(/amber-/);
    expect(magic.className).toContain("text-brand");
  });
});
