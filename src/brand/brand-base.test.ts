import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  Newsreader: () => ({ variable: "font-brand-mock" }),
}));

import { BRAND_FONT_CLASS } from "./fonts";

describe("base da marca", () => {
  it("globals.css define a paleta da direção A", () => {
    const css = readFileSync(
      path.resolve(__dirname, "../app/globals.css"),
      "utf8"
    );
    for (const line of [
      "--color-ink: #1F2430;",
      "--color-ink-soft: #4A4F5C;",
      "--color-line: #DCD2C2;",
      "--color-cream: #F3EDE3;",
      "--color-brand: #8B2635;",
    ]) {
      expect(css).toContain(line);
    }
  });

  it("exporta a classe da fonte da marca", () => {
    expect(BRAND_FONT_CLASS).toBe("font-brand-mock");
  });
});
