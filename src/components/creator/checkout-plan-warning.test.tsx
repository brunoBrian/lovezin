import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StoryPlanCheckInput } from "@/lib/plans";
import { createCheckoutPixAction } from "@/actions/checkout";
import { CheckoutPanel } from "./checkout-panel";

const mockTrackFunnelEvent = vi.fn();
vi.mock("@/lib/analytics/events", () => ({
  trackFunnelEvent: (...args: unknown[]) => mockTrackFunnelEvent(...args),
}));

vi.mock("@/actions/checkout", () => ({
  createCheckoutPixAction: vi.fn(),
  checkPaymentStatusAction: vi.fn(),
  simulateDevPixApprovalAction: vi.fn(),
}));

const TWELVE_MOMENTS: StoryPlanCheckInput = {
  momentCount: 12,
  photoCount: 0,
  themeIndexInOccasion: 0,
  hasMusic: false,
  hasAudioOrVideoMoment: false,
  hasSealedMoment: false,
};

function renderPanel(
  overrides: Partial<ComponentProps<typeof CheckoutPanel>> = {}
) {
  const onPlanApplied = vi.fn();
  const onAdjust = vi.fn();
  const props = {
    storyId: "story-1",
    shortCode: "abc12345",
    initialEmail: "lucas@example.com",
    initialPlanId: "completo" as const,
    planCheckInput: TWELVE_MOMENTS,
    onPlanApplied,
    onAdjust,
    ...overrides,
  };
  const utils = render(<CheckoutPanel {...props} />);
  return { ...utils, props, onPlanApplied, onAdjust };
}

describe("CheckoutPanel — aviso de plano antes do Pix", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("escolher Essencial mostra aviso sem trocar o plano", async () => {
    const user = userEvent.setup();
    const { onPlanApplied } = renderPanel();

    await user.click(screen.getByRole("radio", { name: /essencial/i }));

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(
      "Sua história tem 12 momentos (o plano Essencial permite até 5)."
    );
    expect(onPlanApplied).not.toHaveBeenCalled();
    expect(mockTrackFunnelEvent).not.toHaveBeenCalledWith(
      "plan_selected",
      expect.anything()
    );
    expect(
      (screen.getByRole("radio", { name: /completo/i }) as HTMLInputElement)
        .checked
    ).toBe(true);
    expect(
      (screen.getByRole("radio", { name: /essencial/i }) as HTMLInputElement)
        .checked
    ).toBe(false);
  });

  it("Usar plano Completo mantém Pix habilitado", async () => {
    const user = userEvent.setup();
    const { onPlanApplied } = renderPanel();

    await user.click(screen.getByRole("radio", { name: /essencial/i }));
    await user.click(
      within(screen.getByRole("alert")).getByRole("button", {
        name: "Usar plano Completo",
      })
    );

    expect(onPlanApplied).toHaveBeenCalledWith("completo");
    expect(mockTrackFunnelEvent).toHaveBeenCalledWith("plan_selected", {
      planId: "completo",
    });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: /gerar pix/i })).toBeEnabled();
  });

  it("Voltar e ajustar aplica o menor e desabilita Pix", async () => {
    const user = userEvent.setup();
    const { onPlanApplied, onAdjust, rerender, props } = renderPanel();

    await user.click(screen.getByRole("radio", { name: /essencial/i }));
    await user.click(screen.getByRole("button", { name: "Voltar e ajustar" }));

    expect(onPlanApplied).toHaveBeenCalledWith("essencial");
    expect(mockTrackFunnelEvent).toHaveBeenCalledWith("plan_selected", {
      planId: "essencial",
    });
    // O plano ajustado chega via onPlanApplied("essencial") (acima).
    expect(onAdjust).toHaveBeenCalledWith([
      expect.objectContaining({ kind: "MOMENTS", current: 12, limit: 5 }),
    ]);

    rerender(<CheckoutPanel {...props} initialPlanId="essencial" />);
    expect(screen.getByRole("button", { name: /gerar pix/i })).toBeDisabled();
    expect(
      screen.getByText(
        "Remova os itens fora do plano Essencial para gerar o Pix."
      )
    ).toBeInTheDocument();
  });

  it("plano que comporta aplica direto e dispara plan_selected", async () => {
    const user = userEvent.setup();
    const { onPlanApplied } = renderPanel({
      planCheckInput: { ...TWELVE_MOMENTS, momentCount: 3 },
    });

    await user.click(screen.getByRole("radio", { name: /essencial/i }));

    expect(screen.queryByRole("alert")).toBeNull();
    expect(onPlanApplied).toHaveBeenCalledWith("essencial");
    expect(mockTrackFunnelEvent).toHaveBeenCalledWith("plan_selected", {
      planId: "essencial",
    });
    expect(
      (screen.getByRole("radio", { name: /essencial/i }) as HTMLInputElement)
        .checked
    ).toBe(true);
  });

  it("sem plano que comporte, não oferece Usar plano", async () => {
    const user = userEvent.setup();
    renderPanel({
      planCheckInput: { ...TWELVE_MOMENTS, momentCount: 0, photoCount: 60 },
    });

    await user.click(screen.getByRole("radio", { name: /inesquecível/i }));
    const alert = screen.getByRole("alert");
    expect(
      within(alert).queryByRole("button", { name: /usar plano/i })
    ).toBeNull();
    expect(alert).toHaveTextContent(
      "Nenhum plano comporta todo esse conteúdo. Remova alguns itens para continuar."
    );
    expect(
      within(alert).getByRole("button", { name: "Voltar e ajustar" })
    ).toBeInTheDocument();
  });

  it("Usar plano sugere o menor plano que comporta tudo", async () => {
    const user = userEvent.setup();
    renderPanel({
      initialPlanId: "inesquecivel",
      planCheckInput: { ...TWELVE_MOMENTS, momentCount: 6, photoCount: 40 },
    });

    await user.click(screen.getByRole("radio", { name: /essencial/i }));
    const alert = screen.getByRole("alert");
    expect(
      within(alert).getByRole("button", { name: "Usar plano Inesquecível" })
    ).toBeInTheDocument();
  });

  it("Essencial sem plano que comporte também não oferece Usar plano", async () => {
    const user = userEvent.setup();
    renderPanel({
      planCheckInput: { ...TWELVE_MOMENTS, momentCount: 6, photoCount: 60 },
    });

    await user.click(screen.getByRole("radio", { name: /essencial/i }));
    const alert = screen.getByRole("alert");
    expect(
      within(alert).queryByRole("button", { name: /usar plano/i })
    ).toBeNull();
    expect(alert).toHaveTextContent("Nenhum plano comporta todo esse conteúdo.");
  });

  it("excesso do servidor sugere o plano de choosePlan para o conteúdo atual", async () => {
    const user = userEvent.setup();
    vi.mocked(createCheckoutPixAction).mockResolvedValue({
      status: "excess",
      planId: "completo",
      // requiredPlan null: a heurística antiga caía em "completo".
      excess: [{ kind: "THEME", current: 3, limit: 2, requiredPlan: null }],
      message: "Sua história ultrapassa alguns limites do plano escolhido.",
    });
    const { rerender, props } = renderPanel();

    await user.click(screen.getByRole("button", { name: /gerar pix/i }));
    await screen.findByText(
      "Sua história ultrapassa alguns limites do plano escolhido."
    );
    // Conteúdo atual: 40 fotos não cabem no Completo; o menor que comporta é o Inesquecível.
    rerender(
      <CheckoutPanel
        {...props}
        planCheckInput={{ ...TWELVE_MOMENTS, photoCount: 40 }}
      />
    );

    const alert = screen.getByRole("alert");
    expect(
      within(alert).getByRole("button", { name: "Usar plano Inesquecível" })
    ).toBeInTheDocument();
    expect(
      within(alert).queryByRole("button", { name: "Usar plano Completo" })
    ).toBeNull();
  });

  it("excesso do servidor sem plano que comporte não oferece Usar plano", async () => {
    const user = userEvent.setup();
    vi.mocked(createCheckoutPixAction).mockResolvedValue({
      status: "excess",
      planId: "completo",
      excess: [
        { kind: "PHOTOS", current: 60, limit: 30, requiredPlan: null },
      ],
      message: "Sua história ultrapassa alguns limites do plano escolhido.",
    });
    const { rerender, props } = renderPanel();

    await user.click(screen.getByRole("button", { name: /gerar pix/i }));
    await screen.findByText(
      "Sua história ultrapassa alguns limites do plano escolhido."
    );
    // Conteúdo atual: 60 fotos não cabem em nenhum plano.
    rerender(
      <CheckoutPanel
        {...props}
        planCheckInput={{ ...TWELVE_MOMENTS, photoCount: 60 }}
      />
    );
    const alert = screen.getByRole("alert");

    expect(
      within(alert).queryByRole("button", { name: /usar plano/i })
    ).toBeNull();
    expect(alert).toHaveTextContent(
      "Nenhum plano comporta todo esse conteúdo. Remova alguns itens para continuar."
    );
    expect(
      within(alert).getByRole("button", { name: "Voltar e ajustar" })
    ).toBeInTheDocument();
  });

  it("excesso só no servidor (o que aparece cabe no plano): pede para recarregar, sem dizer que nenhum plano comporta", async () => {
    const user = userEvent.setup();
    vi.mocked(createCheckoutPixAction).mockResolvedValue({
      status: "excess",
      planId: "completo",
      excess: [
        { kind: "PHOTOS", current: 40, limit: 30, requiredPlan: "inesquecivel" },
      ],
      message: "Sua história ultrapassa alguns limites do plano escolhido.",
    });
    renderPanel();

    await user.click(screen.getByRole("button", { name: /gerar pix/i }));
    const alert = await screen.findByRole("alert");

    expect(alert).not.toHaveTextContent("Nenhum plano comporta");
    expect(alert).toHaveTextContent(
      "O que aparece aqui cabe no plano Completo, mas encontramos itens salvos que não estão na tela. Recarregue a página para atualizar sua história e tente de novo."
    );
    expect(
      within(alert).getByRole("button", { name: "Recarregar página" })
    ).toBeInTheDocument();
    expect(
      within(alert).queryByRole("button", { name: /usar plano/i })
    ).toBeNull();
    expect(
      within(alert).queryByRole("button", { name: "Voltar e ajustar" })
    ).toBeNull();
  });

  it("Copiar código Pix é um botão grande (min-h-12)", async () => {
    const user = userEvent.setup();
    vi.mocked(createCheckoutPixAction).mockResolvedValue({
      status: "created",
      paymentId: "pay-1",
      mpPaymentId: "mp-1",
      kind: "PURCHASE",
      planId: "completo",
      fromPlanId: null,
      amountCents: 4990,
      pixQrCode: "",
      pixCopyPaste: "00020101pix",
      expiresAt: "2026-12-13T00:00:00.000Z",
    });
    renderPanel();

    await user.click(screen.getByRole("button", { name: /gerar pix/i }));
    const copy = await screen.findByRole("button", {
      name: /copiar código pix/i,
    });

    expect(copy).toHaveClass("min-h-12");
  });
});
