import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MobileActionBar } from "./mobile-action-bar";

describe("MobileActionBar", () => {
  it("renderiza Voltar, Prévia e ação principal", async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    const onPreview = vi.fn();
    const onNext = vi.fn();
    render(
      <MobileActionBar
        onBack={onBack}
        onPreview={onPreview}
        primary={{ label: "Próximo: Galeria", onClick: onNext }}
      />
    );

    const bar = screen.getByRole("toolbar", { name: /ações da etapa/i });
    expect(bar.className).toMatch(/fixed/);
    expect(bar.className).toMatch(/lg:hidden/);
    expect(bar.className).toMatch(/safe-area-inset-bottom/);

    await user.click(screen.getByRole("button", { name: "Voltar" }));
    await user.click(screen.getByRole("button", { name: /prévia/i }));
    await user.click(screen.getByRole("button", { name: "Próximo: Galeria" }));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onPreview).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("sem primary não há botão de avanço", () => {
    render(<MobileActionBar onBack={() => {}} onPreview={() => {}} />);
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Voltar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /prévia/i })).toBeInTheDocument();
  });

  it("sem onBack não há Voltar", () => {
    render(
      <MobileActionBar
        onPreview={() => {}}
        primary={{ label: "Continuar", onClick: () => {}, disabled: true }}
      />
    );
    expect(screen.queryByRole("button", { name: "Voltar" })).toBeNull();
    expect(screen.getByRole("button", { name: "Continuar" })).toBeDisabled();
  });
});
