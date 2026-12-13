import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EnvelopeArt } from "./envelope-art";
import { getEnvelopePalette } from "./envelope-palette";

describe("EnvelopeArt", () => {
  it("renders the R monogram in the theme wax highlight", () => {
    const { getByTestId, container } = render(<EnvelopeArt themeId="oceano" />);
    const palette = getEnvelopePalette("oceano");
    expect(getByTestId("envelope-seal-monogram").getAttribute("fill")).toBe(
      palette.waxHighlight
    );
    expect(container.querySelector('circle[r="24"]')?.getAttribute("fill")).toBe(
      palette.wax
    );
  });

  it("is decorative", () => {
    const { container } = render(<EnvelopeArt themeId="classico" />);
    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe(
      "true"
    );
  });

  it("does not pull in three", () => {
    const art = readFileSync(join(__dirname, "envelope-art.tsx"), "utf8");
    const palette = readFileSync(join(__dirname, "envelope-palette.ts"), "utf8");
    expect(art).toContain('"./envelope-palette"');
    expect(art).not.toMatch(/from\s+["']three["']/);
    expect(palette).not.toMatch(/from\s+["']three["']/);
  });
});
