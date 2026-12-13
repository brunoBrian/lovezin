import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BrandSignature } from "./brand-signature";

describe("BrandSignature", () => {
  it("assina com selo e link", () => {
    render(<BrandSignature />);
    expect(screen.getByText(/Feito com/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Recordarme" })).toHaveAttribute(
      "href",
      "https://recordarme.com.br"
    );
  });

  it("selo da assinatura não é anunciado", () => {
    const { container } = render(<BrandSignature />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("letra do selo usa --accent-fg para manter contraste", () => {
    const { container } = render(<BrandSignature />);
    const paths = container.querySelectorAll("svg path");
    expect(paths[paths.length - 1]).toHaveAttribute("fill", "var(--accent-fg)");
  });
});
