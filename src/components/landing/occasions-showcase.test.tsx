import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  OccasionsShowcase,
  type ShowcaseOccasionItem,
} from "./occasions-showcase";

vi.mock("@/lib/analytics/events", () => ({
  trackFunnelEvent: vi.fn(),
}));

const SAMPLE_ITEMS: ShowcaseOccasionItem[] = [
  {
    id: "casal",
    label: "Casal",
    heroTitle: "Nossa história de amor",
    heroSubtitle: "Guarde os melhores momentos do relacionamento.",
    ctaLabel: "Criar para casal",
    accentColor: "#8B2635",
    bgColor: "#FAF6F0",
    themeName: "Clássico",
  },
  {
    id: "aniversario",
    label: "Aniversário",
    heroTitle: "Um ano inesquecível",
    heroSubtitle: "Celebre quem faz seus dias mais felizes.",
    ctaLabel: "Criar para aniversário",
    accentColor: "#C2591A",
    bgColor: "#FBF8F3",
    themeName: "Polaroid",
  },
];

describe("OccasionsShowcase (Envelopes Interativos)", () => {
  it("renders interactive envelope cards with create and example links for every occasion", () => {
    render(<OccasionsShowcase items={SAMPLE_ITEMS} />);

    expect(
      screen.getByRole("heading", {
        name: /Para qual ocasião você quer criar hoje\?/i,
      })
    ).toBeInTheDocument();

    expect(screen.getByRole("link", { name: /^Casal$/i })).toHaveAttribute(
      "href",
      "/criar/casal"
    );
    expect(
      screen.getByRole("link", { name: /Ver exemplo de Casal/i })
    ).toHaveAttribute("href", "/exemplo/casal");

    expect(
      screen.getByRole("link", { name: /^Aniversário$/i })
    ).toHaveAttribute("href", "/criar/aniversario");
    expect(
      screen.getByRole("link", { name: /Ver exemplo de Aniversário/i })
    ).toHaveAttribute("href", "/exemplo/aniversario");
  });
});
