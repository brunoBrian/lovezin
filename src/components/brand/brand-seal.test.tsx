import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BrandSeal } from "./brand-seal";

describe("BrandSeal", () => {
  it("sem title é aria-hidden", () => {
    const { container } = render(<BrandSeal color="#1A6B94" />);
    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("com title vira imagem nomeada", () => {
    render(<BrandSeal color="#1A6B94" title="Recordarme" />);
    expect(screen.getByRole("img", { name: "Recordarme" })).toBeTruthy();
  });

  it("usa a cor da cera passada", () => {
    render(<BrandSeal color="#1A6B94" />);
    expect(screen.getByTestId("brand-seal-disc").getAttribute("fill")).toBe("#1A6B94");
  });
});
