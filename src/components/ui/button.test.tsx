import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "./button";

describe("Button", () => {
  it("primary usa a cor da marca e altura mínima de toque", () => {
    render(<Button>Continuar</Button>);
    const b = screen.getByRole("button", { name: "Continuar" });
    expect(b.className).toMatch(/bg-brand/);
    expect(b.className).toMatch(/min-h-11/);
    expect(b.className).toMatch(/focus-visible:ring-2/);
  });

  it("lg usa min-h-12", () => {
    render(<Button size="lg">Pagar</Button>);
    expect(screen.getByRole("button", { name: "Pagar" }).className).toMatch(/min-h-12/);
  });
});
