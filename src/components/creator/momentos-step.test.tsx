import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { casalOccasion } from "@/occasions/casal";
import { HelpDialog } from "./steps/momentos/help-dialog";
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
const mockCreateOrGetDraftAction = vi.fn();

vi.mock("@/actions/story", () => ({
  createOrGetDraftAction: (...args: unknown[]) =>
    mockCreateOrGetDraftAction(...args),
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
    moments: [],
    galleryPhotos: [],
    ...over,
  };
}

function renderShell(over: Partial<CreatorStoryData> = {}) {
  return render(
    <StoryCreatorShell
      mode="create"
      occasion={casalOccasion}
      initialStory={buildStory(over)}
    />
  );
}

describe("Momentos em 3 sub-etapas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateDraftFieldsAction.mockResolvedValue({ ok: true, data: undefined });
  });

  it("mostra sub-etapa 1 de 3 com editor e faixa de ajuda", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));

    expect(screen.getByText("Momentos · 1 de 3")).toBeInTheDocument();
    const progress = screen.getByRole("progressbar");
    expect(progress).toHaveAttribute("aria-valuenow", "1");
    expect(progress).toHaveAttribute("aria-valuemax", "3");
    expect(
      screen.getByRole("button", { name: /adicionar momento/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /rascunho mágico/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /conte por áudio/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /arco com ia/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("textbox", { name: /carta final/i })
    ).not.toBeInTheDocument();
  });

  it("avança até a carta e mantém o texto ao voltar", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));
    await user.click(momentosSection().getByRole("button", { name: "Próximo: Galeria" }));
    expect(screen.getByText("Momentos · 2 de 3")).toBeInTheDocument();
    await user.click(
      momentosSection().getByRole("button", { name: "Próximo: Carta final" })
    );
    expect(screen.getByText("Momentos · 3 de 3")).toBeInTheDocument();

    await user.type(
      screen.getByRole("textbox", { name: "Carta final" }),
      "Te amo"
    );
    await user.click(momentosSection().getByRole("button", { name: "Voltar" }));
    expect(screen.getByText("Momentos · 2 de 3")).toBeInTheDocument();
    await user.click(
      momentosSection().getByRole("button", { name: "Próximo: Carta final" })
    );

    expect(screen.getByRole("textbox", { name: "Carta final" })).toHaveValue(
      "Te amo"
    );
  });

  it("Para quem não tem mais Epílogo", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(
      screen.getByRole("button", { name: /ver todos os campos/i })
    );

    expect(
      screen.getByRole("textbox", { name: /dedicatória/i })
    ).toBeInTheDocument();
    expect(screen.queryByText(/epílogo/i)).not.toBeInTheDocument();
  });

  it("voltar de Aparência reabre a última sub-etapa", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));
    await user.click(momentosSection().getByRole("button", { name: "Próximo: Galeria" }));
    await user.click(
      momentosSection().getByRole("button", { name: "Próximo: Carta final" })
    );
    await user.click(
      momentosSection().getByRole("button", { name: /continuar para aparência/i })
    );
    // Momentos fica montada mas oculta (preserva rascunhos): não visível.
    expect(
      screen.queryByText(/momentos · \d de 3/i, {
        ignore: "script, style, [hidden] *",
      })
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));

    expect(screen.getByText("Momentos · 3 de 3")).toBeInTheDocument();
  });

  it("checklist de galeria abre a sub-etapa galeria", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole("button", { name: /4\. revisar/i }));
    const checklist = screen.getByRole("region", {
      name: /checklist de conteúdo/i,
    });
    await user.click(
      within(checklist).getByRole("button", { name: /fotos na galeria/i })
    );

    expect(screen.getByText("Momentos · 2 de 3")).toBeInTheDocument();
  });

  it("checklist de momentos abre a linha do tempo", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));
    await user.click(momentosSection().getByRole("button", { name: "Próximo: Galeria" }));
    await user.click(screen.getByRole("button", { name: /4\. revisar/i }));
    const checklist = screen.getByRole("region", {
      name: /checklist de conteúdo/i,
    });
    await user.click(
      within(checklist).getByRole("button", {
        name: /pelo menos 1 momento/i,
      })
    );

    expect(screen.getByText("Momentos · 1 de 3")).toBeInTheDocument();
  });

  it("barra mobile acompanha a sub-etapa com as mesmas ações", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));
    const bar = () =>
      within(screen.getByRole("toolbar", { name: /ações da etapa/i }));

    await user.click(bar().getByRole("button", { name: "Próximo: Galeria" }));
    expect(screen.getByText("Momentos · 2 de 3")).toBeInTheDocument();
    await user.click(
      bar().getByRole("button", { name: "Próximo: Carta final" })
    );
    expect(screen.getByText("Momentos · 3 de 3")).toBeInTheDocument();
    await user.click(bar().getByRole("button", { name: "Voltar" }));
    expect(screen.getByText("Momentos · 2 de 3")).toBeInTheDocument();
    await user.click(
      bar().getByRole("button", { name: "Próximo: Carta final" })
    );
    await user.click(
      bar().getByRole("button", { name: /continuar para aparência/i })
    );
    expect(bar().getByRole("button", { name: /ir para revisão/i })).toBeInTheDocument();
    await user.click(bar().getByRole("button", { name: /ir para revisão/i }));
    // Revisar e pagar: só Voltar e Prévia (o Pix tem seu próprio botão).
    expect(bar().getAllByRole("button")).toHaveLength(2);
    await user.click(bar().getByRole("button", { name: /prévia/i }));
    expect(
      await screen.findByRole("dialog", { name: /pré-visualização/i })
    ).toBeInTheDocument();
  });

  it("Voltar na sub-etapa 1 vai para Para quem", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));
    await user.click(momentosSection().getByRole("button", { name: "Voltar" }));

    // Momentos fica montada mas oculta (preserva rascunhos): não visível.
    expect(
      screen.queryByText(/momentos · \d de 3/i, {
        ignore: "script, style, [hidden] *",
      })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /1\. para quem/i })
    ).toHaveAttribute("aria-current", "step");
  });

  it("atalhos de áudio e arco abrem em diálogo e mostram aviso quando bloqueados", async () => {
    const user = userEvent.setup();
    render(
      <StoryCreatorShell
        mode="create"
        occasion={casalOccasion}
        initialPlanId="essencial"
        initialStory={buildStory()}
      />
    );

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));
    await user.click(screen.getByRole("button", { name: /conte por áudio/i }));

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("button", { name: /ver planos/i })
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: /fechar/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /adicionar momento/i })
    ).toBeInTheDocument();
  });

  it("alerta sobre rascunho de novo momento ao trocar de sub-etapa e mantém o texto se continuar sem salvar", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));
    await user.type(
      screen.getByRole("textbox", { name: /título do momento/i }),
      "Primeiro café"
    );
    await user.click(momentosSection().getByRole("button", { name: "Próximo: Galeria" }));

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(/você tem um momento não salvo/i)
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", { name: /continuar sem salvar/i })
    );

    expect(
      screen.queryByRole("textbox", { name: /título do momento/i })
    ).not.toBeInTheDocument();
    await user.click(momentosSection().getByRole("button", { name: "Voltar" }));

    expect(
      screen.getByRole("textbox", { name: /título do momento/i })
    ).toHaveValue("Primeiro café");
  });

  it("alerta sobre rascunho de novo momento ao sair de Momentos e mantém o texto se continuar sem salvar", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));
    await user.type(
      screen.getByRole("textbox", { name: /título do momento/i }),
      "Primeiro café"
    );
    await user.click(screen.getByRole("button", { name: /3\. aparência/i }));

    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: /continuar sem salvar/i })
    );

    expect(
      screen.queryByRole("textbox", { name: /título do momento/i })
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));

    expect(
      screen.getByRole("textbox", { name: /título do momento/i })
    ).toHaveValue("Primeiro café");
  });

  it("trocar de sub-etapa leva o foco ao título da sub-etapa", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));
    await user.click(
      momentosSection().getByRole("button", { name: "Próximo: Galeria" })
    );

    expect(
      screen.getByRole("heading", { level: 2, name: "Galeria e vídeo" })
    ).toHaveFocus();
  });

  it("trocar de etapa leva o foco ao título da etapa", async () => {
    const user = userEvent.setup();
    renderShell();
    // Primeira montagem não mexe no foco.
    expect(document.body).toHaveFocus();

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));
    expect(
      screen.getByRole("heading", { level: 2, name: "Linha do tempo" })
    ).toHaveFocus();

    await user.click(screen.getByRole("button", { name: /3\. aparência/i }));
    expect(
      screen.getByRole("heading", { level: 2, name: "Tema visual" })
    ).toHaveFocus();
  });

  it("mantém o estado do Conte por áudio ao fechar e reabrir o diálogo", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));
    await user.click(screen.getByRole("button", { name: /conte por áudio/i }));
    let dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("checkbox", { name: /lgpd/i }));
    expect(within(dialog).getByRole("checkbox", { name: /lgpd/i })).toBeChecked();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("checkbox", { name: /lgpd/i })
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /conte por áudio/i }));
    dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("checkbox", { name: /lgpd/i })).toBeChecked();
  });

  it("mostra erro visível quando o rascunho não pôde ser preparado", async () => {
    const user = userEvent.setup();
    mockCreateOrGetDraftAction.mockResolvedValue({
      ok: false,
      error: "Falhou",
    });
    render(
      <StoryCreatorShell mode="create" occasion={casalOccasion} initialStory={null} />
    );

    await user.click(screen.getByRole("button", { name: /2\. momentos/i }));

    expect(
      await screen.findByText("Não foi possível preparar seu rascunho.", {
        ignore: "[hidden] *",
      })
    ).toBeInTheDocument();
    expect(screen.queryByText(/preparando seu rascunho/i)).not.toBeInTheDocument();
  });
});

describe("HelpDialog", () => {
  it("bloqueia Esc enquanto preventDismiss está ativo", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <HelpDialog open title="Ajuda" preventDismiss onOpenChange={onOpenChange}>
        <p>Conteúdo</p>
      </HelpDialog>
    );

    expect(within(screen.getByRole("dialog")).getByText("Conteúdo")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(onOpenChange).not.toHaveBeenCalled();

    rerender(
      <HelpDialog open title="Ajuda" onOpenChange={onOpenChange}>
        <p>Conteúdo</p>
      </HelpDialog>
    );
    await user.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("desabilita o X e mantém aberto enquanto preventDismiss está ativo", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <HelpDialog open title="Ajuda" preventDismiss onOpenChange={onOpenChange}>
        <p>Conteúdo</p>
      </HelpDialog>
    );

    const close = screen.getByRole("button", { name: /fechar ajuda/i });
    expect(close).toBeDisabled();
    expect(screen.getByText("Pare a gravação para fechar")).toBeInTheDocument();
    await user.click(close);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
