import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AnimationPicker } from "./animation-picker";

describe("AnimationPicker", () => {
  it("renders all curated background animation options and triggers onSelectAnimation", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <AnimationPicker
        selectedThemeId="classico"
        selectedAnimation={null}
        onSelectAnimation={onSelect}
      />
    );

    const autoBtn = screen.getByRole("button", { name: /Padrão do tema/i });
    expect(autoBtn).toHaveAttribute("aria-pressed", "true");

    const heartsBtn = screen.getByRole("button", {
      name: /Corações flutuantes/i,
    });
    expect(heartsBtn).toHaveAttribute("aria-pressed", "false");

    await user.click(heartsBtn);
    expect(onSelect).toHaveBeenCalledWith("floating-hearts");

    const confettiBtn = screen.getByRole("button", {
      name: /Confetes festivos/i,
    });
    await user.click(confettiBtn);
    expect(onSelect).toHaveBeenCalledWith("confetti-rain");

    const firefliesBtn = screen.getByRole("button", {
      name: /Vagalumes mágicos/i,
    });
    await user.click(firefliesBtn);
    expect(onSelect).toHaveBeenCalledWith("fireflies");

    await user.click(autoBtn);
    expect(onSelect).toHaveBeenCalledWith(null);
  });
});
