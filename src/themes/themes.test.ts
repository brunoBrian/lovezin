import { createElement } from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { getAllowedThemes, getTheme, THEME_IDS } from "./index";
import { ThemeWrapper } from "@/components/story/theme-wrapper";

function hexToRelativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const lumA = hexToRelativeLuminance(hexA);
  const lumB = hexToRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("themes", () => {
  it("limits essencial to first 2 themes of the occasion and unlocks all on completo and inesquecivel", () => {
    const essencialThemes = getAllowedThemes("casal", "essencial");
    const completoThemes = getAllowedThemes("casal", "completo");
    const inesquecivelThemes = getAllowedThemes("casal", "inesquecivel");

    expect(essencialThemes).toHaveLength(2);
    expect(completoThemes.length).toBeGreaterThanOrEqual(7);
    expect(inesquecivelThemes).toHaveLength(completoThemes.length);
  });

  it("includes natalino in getAllowedThemes('natal', 'essencial') and exposes each occasion's defaultTheme on essencial", () => {
    const natalEssencial = getAllowedThemes("natal", "essencial");
    expect(natalEssencial).toHaveLength(2);
    expect(natalEssencial.map((t) => t.id)).toContain("natalino");
    expect(natalEssencial[0]?.id).toBe("natalino");
  });

  it("exposes CSS variables for every named theme including natalino", () => {
    for (const id of THEME_IDS) {
      const theme = getTheme(id);
      expect(theme.id).toBe(id);
      expect(theme.cssVars["--bg"]).toBeTruthy();
      expect(theme.cssVars["--fg"]).toBeTruthy();
      expect(theme.cssVars["--fg-muted"]).toBeTruthy();
      expect(theme.cssVars["--accent"]).toBeTruthy();
      expect(theme.cssVars["--accent-fg"]).toBeTruthy();
      expect(theme.cssVars["--font-display"]).toBeTruthy();
      expect(theme.cssVars["--font-body"]).toBeTruthy();
    }
  });

  it("satisfies WCAG AA contrast (>= 4.5:1) across all themes", () => {
    for (const id of THEME_IDS) {
      const { cssVars } = getTheme(id);
      expect(contrastRatio(cssVars["--fg"], cssVars["--bg"])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(cssVars["--fg"], cssVars["--bg-elevated"])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(cssVars["--fg-muted"], cssVars["--bg"])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(cssVars["--fg-muted"], cssVars["--bg-elevated"])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(cssVars["--accent-fg"], cssVars["--accent"])).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("ThemeWrapper applies data-theme, CSS variables, and reduced-motion classes", () => {
    const { container } = render(
      createElement(
        ThemeWrapper,
        { themeId: "noite-estrelada" },
        createElement("p", null, "Nossa história")
      )
    );

    const wrapper = container.querySelector('[data-theme="noite-estrelada"]');
    expect(wrapper).toBeInstanceOf(HTMLElement);
    const el = wrapper as HTMLElement;
    expect(el).toHaveAttribute("data-theme", "noite-estrelada");
    expect(el.style.getPropertyValue("--bg")).toBe(
      getTheme("noite-estrelada").cssVars["--bg"]
    );
    expect(el.style.getPropertyValue("--fg")).toBe(
      getTheme("noite-estrelada").cssVars["--fg"]
    );
    expect(el.style.fontFamily).toBe("var(--font-body)");
    expect(el.className).toContain("font-[family-name:var(--font-body)]");
    expect(el.className).not.toContain("font-[var(--font-body)]");
    expect(el.className).toContain("motion-reduce:animate-none");
    expect(screen.getByText("Nossa história")).toBeInTheDocument();
  });

  it("references matching display and body font CSS variables for every theme", () => {
    for (const id of THEME_IDS) {
      const theme = getTheme(id);
      expect(theme.cssVars["--font-display"]).toContain(theme.fonts.displayCssVar);
      expect(theme.cssVars["--font-body"]).toContain(theme.fonts.bodyCssVar);
    }
  });
});
