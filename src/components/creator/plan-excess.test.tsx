import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlanId } from "@/lib/plans";
import { casalOccasion } from "@/occasions/casal";
import { StoryCreatorShell, type CreatorStoryData } from "./story-creator-shell";

/** Botões no fim da etapa (a barra mobile repete os rótulos; ver toolbar). */
function momentosSection() {
  return within(screen.getByRole("region", { name: "Momentos" }));
}


vi.mock("@/actions/ai", () => ({
  rewriteMomentWithAiAction: vi.fn(),
  generateMagicDraftAction: vi.fn(),
  generateNarrativeArcAction: vi.fn(),
  persistMagicDraftAction: vi.fn(),
  spellCheckStoryAction: vi.fn(),
}));

vi.mock("@/actions/moments", () => ({
  addMomentAction: vi.fn(),
  updateMomentAction: vi.fn(),
  deleteMomentAction: vi.fn(),
  reorderMomentsAction: vi.fn(),
}));

const mockUpdateDraftFieldsAction = vi.fn();

vi.mock("@/actions/story", () => ({
  createOrGetDraftAction: vi.fn(),
  updateDraftFieldsAction: (...args: unknown[]) =>
    mockUpdateDraftFieldsAction(...args),
  requestUploadUrlAction: vi.fn(),
  registerMediaAction: vi.fn(),
  deleteMediaAction: vi.fn(),
  deleteStoryAction: vi.fn(),
}));

vi.mock("@/actions/magic-link", () => ({
  sendResumeLinkAction: vi.fn(),
  resendEditLinkAction: vi.fn(),
}));

vi.mock("@/actions/tell-by-audio", () => ({
  tellByAudioAction: vi.fn(),
}));

vi.mock("@/actions/checkout", () => ({
  createCheckoutPixAction: vi.fn(),
  checkPaymentStatusAction: vi.fn(),
  simulateDevPixApprovalAction: vi.fn(),
}));

const SEVEN_MOMENTS = Array.from({ length: 7 }, (_, i) => ({
  id: `m-${i}`,
  position: i,
  title: `Lembrança ${i + 1}`,
  text: "Texto.",
}));

function buildStory(over: Partial<CreatorStoryData> = {}): CreatorStoryData {
  return {
    id: "story-1",
    shortCode: "abc12345",
    status: "DRAFT",
    planId: null,
    editUntil: null,
    themeId: "classico",
    recipientNames: ["Ana", "Lucas"],
    creatorName: "Lucas",
    dedication: "Para sempre.",
    intro: null,
    epilogue: null,
    counterStartAt: null,
    musicUrl: null,
    creatorEmail: null,
    moments: SEVEN_MOMENTS,
    galleryPhotos: [],
    ...over,
  };
}

function renderShell(
  planId: PlanId,
  over: Partial<CreatorStoryData> = {}
) {
  return render(
    <StoryCreatorShell
      mode="create"
      occasion={casalOccasion}
      initialPlanId={planId}
      initialStory={buildStory(over)}
    />
  );
}

const BANNER_NAME = /Alguns itens estão fora do plano Essencial/;

describe("Conteúdo fora do plano marcado", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateDraftFieldsAction.mockResolvedValue({ ok: true, data: undefined });
  });

  it("marca momentos excedentes sem escondê-los", async () => {
    const user = userEvent.setup();
    renderShell("essencial");

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));

    const list = screen.getByRole("list", { name: "Lista de momentos" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(7);
    const badges = screen.getAllByText("Fora do Essencial");
    expect(badges).toHaveLength(2);
    // Os dois últimos (6º e 7º, na ordem exibida) é que ficam marcados.
    const items = within(list).getAllByRole("listitem");
    expect(within(items[5]!).getByText("Fora do Essencial")).toBeInTheDocument();
    expect(within(items[6]!).getByText("Fora do Essencial")).toBeInTheDocument();
    expect(within(items[4]!).queryByText("Fora do Essencial")).toBeNull();
    // Controles de remover continuam lá.
    expect(
      within(items[6]!).getByRole("button", { name: /remover momento/i })
    ).toBeInTheDocument();
  });

  it("banner explica e leva aos planos", async () => {
    const user = userEvent.setup();
    renderShell("essencial");

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));

    const banner = screen.getByRole("status", { name: BANNER_NAME });
    expect(banner).toHaveTextContent("Alguns itens estão fora do plano Essencial");
    expect(banner).toHaveTextContent(
      "Sua história tem 7 momentos (o plano Essencial permite até 5)."
    );

    await user.click(within(banner).getByRole("button", { name: "Ver planos" }));

    expect(
      screen.getByRole("button", { name: /4\. revisar e pagar/i })
    ).toHaveAttribute("aria-current", "step");
    expect(
      screen.getByRole("region", { name: /escolha seu plano/i })
    ).toBeInTheDocument();
  });

  it("banner também aparece em Aparência", async () => {
    const user = userEvent.setup();
    renderShell("essencial");

    await user.click(screen.getByRole("button", { name: /3\. aparência/i }));

    expect(
      screen.getByRole("status", { name: BANNER_NAME })
    ).toBeInTheDocument();
  });

  it("Revisar e pagar lista os excessos do plano em vigor", async () => {
    const user = userEvent.setup();
    renderShell("essencial");

    await user.click(
      screen.getByRole("button", { name: /4\. revisar e pagar/i })
    );

    const plans = screen.getByRole("region", { name: /escolha seu plano/i });
    const banner = within(plans).getByRole("status", { name: BANNER_NAME });
    expect(banner).toHaveTextContent(
      "Sua história tem 7 momentos (o plano Essencial permite até 5)."
    );
    expect(
      screen.getByRole("button", { name: /gerar pix/i })
    ).toBeDisabled();
  });

  it("marca fotos da galeria acima do limite", async () => {
    const user = userEvent.setup();
    const galleryPhotos = Array.from({ length: 15 }, (_, i) => ({
      id: `p-${i}`,
      url: `https://cdn.example.com/p-${i}.jpg`,
    }));
    // 2 fotos em momentos + 15 na galeria = 17 > 15 (Essencial).
    const moments = SEVEN_MOMENTS.slice(0, 3).map((m, i) => ({
      ...m,
      photoUrl: i < 2 ? `https://cdn.example.com/m-${i}.jpg` : null,
    }));
    renderShell("essencial", { moments, galleryPhotos });

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));
    await user.click(momentosSection().getByRole("button", { name: "Próximo: Galeria" }));

    const gallery = screen.getByRole("list", { name: "Fotos da galeria" });
    const items = within(gallery).getAllByRole("listitem");
    expect(within(gallery).getAllByText("Fora do Essencial")).toHaveLength(2);
    expect(within(items[13]!).getByText("Fora do Essencial")).toBeInTheDocument();
    expect(within(items[14]!).getByText("Fora do Essencial")).toBeInTheDocument();
    expect(within(items[12]!).queryByText("Fora do Essencial")).toBeNull();
  });

  it("sem excesso não há banner", async () => {
    const user = userEvent.setup();
    renderShell("completo");

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));

    expect(screen.queryByText(/fora do plano/i)).toBeNull();
    expect(screen.queryByText(/^Fora do /)).toBeNull();
  });

  it("contador da galeria usa a mesma contagem do Pix (inclui fotos dos momentos)", async () => {
    const user = userEvent.setup();
    const galleryPhotos = Array.from({ length: 12 }, (_, i) => ({
      id: `p-${i}`,
      url: `https://cdn.example.com/p-${i}.jpg`,
    }));
    // 3 fotos em momentos + 12 na galeria = 15 = limite do Essencial.
    const moments = SEVEN_MOMENTS.slice(0, 3).map((m, i) => ({
      ...m,
      photoUrl: `https://cdn.example.com/m-${i}.jpg`,
    }));
    renderShell("essencial", { moments, galleryPhotos });

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));
    await user.click(momentosSection().getByRole("button", { name: "Próximo: Galeria" }));

    expect(
      screen.getByText("15 de 15 fotos (inclui fotos dos momentos)")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Limite de 15 fotos atingido para o plano Essencial.")
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Adicionar fotos à galeria")
    ).not.toBeInTheDocument();
  });

  it("contador da galeria sem fotos em momentos não mostra a observação", async () => {
    const user = userEvent.setup();
    const galleryPhotos = Array.from({ length: 4 }, (_, i) => ({
      id: `p-${i}`,
      url: `https://cdn.example.com/p-${i}.jpg`,
    }));
    renderShell("essencial", {
      moments: SEVEN_MOMENTS.slice(0, 3),
      galleryPhotos,
    });

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));
    await user.click(momentosSection().getByRole("button", { name: "Próximo: Galeria" }));

    expect(screen.getByText("4 de 15 fotos")).toBeInTheDocument();
    expect(screen.queryByText(/inclui fotos dos momentos/)).toBeNull();
  });

  it("modo edição pago: avisos dizem 'Sua história está no plano'", async () => {
    const user = userEvent.setup();
    render(
      <StoryCreatorShell
        mode="edit"
        occasion={casalOccasion}
        initialStory={buildStory({
          status: "PAID",
          planId: "essencial",
          editUntil: "2999-01-01T00:00:00.000Z",
          moments: SEVEN_MOMENTS.slice(0, 3),
        })}
      />
    );

    await user.click(screen.getByRole("button", { name: /3\. aparência/i }));
    expect(
      screen.getAllByText(/^Sua história está no plano Essencial\./).length
    ).toBeGreaterThan(0);
    expect(screen.queryByText(/Você está criando no plano/)).toBeNull();

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));
    expect(screen.queryByText(/Você está criando no plano/, { ignore: "[hidden] *" })).toBeNull();
  });

  it("modo edição: aviso do PIN usa o plano pago (Essencial), não o Completo", async () => {
    const user = userEvent.setup();
    render(
      <StoryCreatorShell
        mode="edit"
        occasion={casalOccasion}
        initialStory={buildStory({
          status: "PAID",
          planId: "essencial",
          editUntil: "2999-01-01T00:00:00.000Z",
          moments: SEVEN_MOMENTS.slice(0, 3),
        })}
      />
    );

    await user.click(screen.getByRole("button", { name: /4\. revisar/i }));
    const pin = screen.getByRole("region", { name: "Proteção por PIN" });

    expect(pin).toHaveTextContent("Sua história está no plano Essencial.");
    expect(pin).not.toHaveTextContent("Completo.");
    expect(pin).not.toHaveTextContent("Você está criando");
  });
});
