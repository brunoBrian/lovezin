import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listOccasions } from "@/occasions";
import { THEME_IDS } from "@/themes";
import HomePage from "./page";

const { trackFunnelEventMock } = vi.hoisted(() => ({
  trackFunnelEventMock: vi.fn(),
}));

vi.mock("@/lib/analytics/events", () => ({
  trackFunnelEvent: trackFunnelEventMock,
}));

describe("HomePage V2 landing page", () => {
  beforeEach(() => {
    trackFunnelEventMock.mockClear();
  });

  it("renders the emotional hero and 3-step how-it-works section", () => {
    render(<HomePage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /cada história com a cara de quem recebe/i,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText(`Escolha entre ${THEME_IDS.length} temas`, {
        exact: false,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /^criar a minha história$/i })
    ).toHaveAttribute("href", "#ocasioes");
    expect(
      screen.getByRole("link", { name: /^ver os temas$/i })
    ).toHaveAttribute("href", "#ocasioes");
    expect(screen.getByText("Tema Oceano")).toBeInTheDocument();
    expect(screen.getByText("Tema Noite Estrelada")).toBeInTheDocument();
    expect(screen.getByText("Tema Clássico")).toBeInTheDocument();
    expect(screen.getAllByTestId("envelope-seal-monogram")).toHaveLength(3);
    expect(
      screen.queryByText(/presente digital personalizado em minutos/i)
    ).not.toBeInTheDocument();

    const headerLogo = within(screen.getByRole("banner")).getByRole("link", {
      name: /recordarme/i,
    });
    expect(
      headerLogo.querySelector('[data-testid="brand-seal-disc"]')
    ).not.toBeNull();

    expect(
      screen.getByRole("heading", { name: /como funciona/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 3,
        name: /entrevista.*rascunho mágico/i,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 3, name: /modo surpresa/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 3, name: /qr code a6.*edição/i })
    ).toBeInTheDocument();
  });

  it("renders a card with /criar/[occasion] and /exemplo/[occasion] links for every registered occasion", () => {
    render(<HomePage />);

    const occasions = listOccasions();
    expect(occasions.map((o) => o.id)).toEqual([
      "casal",
      "maes",
      "pais",
      "natal",
      "amizade",
      "aniversario",
    ]);

    for (const occasion of occasions) {
      const createLink = screen.getByRole("link", {
        name: new RegExp(`^${occasion.label}$`, "i"),
      });
      expect(createLink).toHaveAttribute("href", `/criar/${occasion.id}`);

      const exampleLink = screen.getByRole("link", {
        name: new RegExp(`ver exemplo.*${occasion.label}`, "i"),
      });
      expect(exampleLink).toHaveAttribute("href", `/exemplo/${occasion.id}`);
    }
  });

  it("renders all 3 pricing plans with visible prices before the creation flow", () => {
    render(<HomePage />);

    expect(screen.getByText("Essencial")).toBeInTheDocument();
    expect(screen.getByText("Completo")).toBeInTheDocument();
    expect(screen.getByText("Inesquecível")).toBeInTheDocument();

    expect(screen.getByText("R$ 19,90")).toBeInTheDocument();
    expect(screen.getByText("R$ 34,90")).toBeInTheDocument();
    expect(screen.getByText("R$ 59,90")).toBeInTheDocument();
    expect(screen.getByText(/mais escolhido/i)).toBeInTheDocument();
  });

  it("renders all 7 FAQ questions and accessible answers in the DOM", () => {
    render(<HomePage />);

    const faqChecks: Array<{ question: RegExp; answer: RegExp }> = [
      {
        question: /quanto tempo demora para ficar pronto/i,
        answer: /na hora.*confirmação do pix/i,
      },
      {
        question: /posso editar depois de pagar/i,
        answer: /essencial.*30 dias.*completo.*inesquecível.*para sempre/i,
      },
      {
        question: /o link ou qr code expira/i,
        answer: /nunca expira/i,
      },
      {
        question: /como funciona o pagamento/i,
        answer: /pix único.*mercado pago.*sem assinatura/i,
      },
      {
        question: /é seguro e privado\? posso colocar senha \(pin\) e agendar a abertura/i,
        answer: /noindex.*pin.*entrega agendada/i,
      },
      {
        question: /preciso saber escrever bem\? como funciona a ia/i,
        answer: /entrevista guiada.*melhorar com ia.*conte por áudio/i,
      },
      {
        question: /e se eu me arrepender\? tem reembolso/i,
        answer: /7 dias/i,
      },
    ];

    for (const { question, answer } of faqChecks) {
      expect(screen.getByText(question)).toBeInTheDocument();
      expect(screen.getByText(answer)).toBeInTheDocument();
    }
  });

  it("renders links to /editar, /termos, and /privacidade", () => {
    render(<HomePage />);

    const editLinks = screen.getAllByRole("link", {
      name: /editar/i,
    });
    expect(
      editLinks.some((link) => link.getAttribute("href") === "/editar")
    ).toBe(true);

    const termsLinks = screen.getAllByRole("link", {
      name: /termos/i,
    });
    expect(
      termsLinks.some((link) => link.getAttribute("href") === "/termos")
    ).toBe(true);

    const privacyLink = screen.getByRole("link", {
      name: /privacidade/i,
    });
    expect(privacyLink).toHaveAttribute("href", "/privacidade");
  });

  it("tracks landing_view on mount and occasion_selected on occasion click", () => {
    render(<HomePage />);

    expect(trackFunnelEventMock).toHaveBeenCalledWith("landing_view");

    const casalLink = screen.getByRole("link", { name: /^casal$/i });
    fireEvent.click(casalLink);

    expect(trackFunnelEventMock).toHaveBeenCalledWith("occasion_selected", {
      occasion: "casal",
    });
  });
});
