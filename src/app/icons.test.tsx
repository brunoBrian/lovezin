import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { monogramToSvgPath } from "@/brand/monogram";

const captured: unknown[] = [];
vi.mock("next/og", () => ({
  ImageResponse: class {
    constructor(element: unknown) {
      captured.push(element);
    }
  },
}));

import Icon from "./icon";
import AppleIcon from "./apple-icon";

describe("ícones do site", () => {
  it("ícones usam o selo R da marca", () => {
    for (const make of [Icon, AppleIcon]) {
      captured.length = 0;
      make();
      const { container } = render(captured[0] as React.ReactElement);
      const letter = Array.from(container.querySelectorAll("path")).find(
        (p) => p.getAttribute("d") === monogramToSvgPath(),
      );
      expect(letter).toBeTruthy();
      expect(letter!.getAttribute("fill")).toBe("#F3EDE3");
      expect(container.querySelector('[fill="#8B2635"]')).toBeTruthy();
    }
  });
});
