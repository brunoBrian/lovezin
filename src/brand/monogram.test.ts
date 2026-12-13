import { describe, expect, it } from "vitest";
import { MONOGRAM_R, monogramToSvgPath } from "./monogram";

describe("monograma R", () => {
  it("svg path começa com M e fecha cada contorno", () => {
    const d = monogramToSvgPath();
    expect(d.startsWith("M")).toBe(true);
    const zCount = (d.match(/Z/g) ?? []).length;
    expect(zCount).toBe(1 + MONOGRAM_R.holes.length);
  });
});
