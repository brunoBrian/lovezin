import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { UpgradeNotice } from "./upgrade-notice";

describe("UpgradeNotice", () => {
  it("explica a origem do limite e leva aos planos", async () => {
    const onSeePlans = vi.fn();
    render(
      <UpgradeNotice
        currentPlanId="completo"
        feature="Cartas lacradas"
        requiredPlanId="inesquecivel"
        onSeePlans={onSeePlans}
      />
    );
    expect(
      screen.getByText(
        "Você está criando no plano Completo. Cartas lacradas fazem parte do Inesquecível."
      )
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Ver planos" }));
    expect(onSeePlans).toHaveBeenCalledOnce();
  });

  it("usa o nome do plano vigente vindo da landing", () => {
    render(
      <UpgradeNotice
        currentPlanId="essencial"
        feature="Música de fundo"
        requiredPlanId="completo"
        onSeePlans={() => {}}
      />
    );
    expect(screen.getByText(/^Você está criando no plano Essencial\./)).toBeInTheDocument();
  });

  it("história paga: fala do plano da história, não de criação", () => {
    render(
      <UpgradeNotice
        currentPlanId="essencial"
        feature="Cartas lacradas"
        requiredPlanId="inesquecivel"
        onSeePlans={() => {}}
        paid
      />
    );
    expect(
      screen.getByText(
        "Sua história está no plano Essencial. Cartas lacradas fazem parte do Inesquecível."
      )
    ).toBeInTheDocument();
  });

  it("description substitui a segunda frase", () => {
    render(
      <UpgradeNotice
        currentPlanId="essencial"
        feature="Vídeo"
        requiredPlanId="completo"
        description="Vídeo faz parte do Completo."
        onSeePlans={() => {}}
      />
    );
    expect(
      screen.getByText("Você está criando no plano Essencial. Vídeo faz parte do Completo.")
    ).toBeInTheDocument();
  });
});
