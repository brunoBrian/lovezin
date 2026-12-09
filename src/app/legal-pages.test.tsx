import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PLANS } from "@/lib/plans";
import PrivacidadePage, {
  metadata as privacidadeMetadata,
} from "./privacidade/page";
import TermosPage, { metadata as termosMetadata } from "./termos/page";

describe("Legal pages", () => {
  describe("/termos", () => {
    it("exports metadata with title and description", () => {
      expect(termosMetadata.title).toBeTruthy();
      expect(termosMetadata.description).toBeTruthy();
    });

    it("covers link permanence, dynamic plan edit windows, refund policy, acceptable use, and navigation", () => {
      render(<TermosPage />);

      expect(
        screen.getByRole("heading", { level: 1, name: /termos de uso/i })
      ).toBeInTheDocument();

      // Link permanence and permanent QR redirect
      expect(
        screen.getByText(/permanecem acessíveis no ar/i)
      ).toBeInTheDocument();
      expect(screen.getByText(/\/q\/\[code\]/i)).toBeInTheDocument();

      // Dynamic edit window from PLANS
      const essencialDays = PLANS.essencial.editWindowDays;
      expect(essencialDays).toBe(30);
      expect(
        screen.getAllByText(new RegExp(`${essencialDays}\\s+dias`, "i")).length
      ).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/para sempre/i).length).toBeGreaterThanOrEqual(
        1
      );
      expect(screen.getAllByText(/upgrade/i).length).toBeGreaterThanOrEqual(1);

      // Refund policy & acceptable use
      expect(screen.getByText(/7 dias/i)).toBeInTheDocument();
      expect(screen.getByText(/direitos autorais/i)).toBeInTheDocument();

      // Navigation links
      const homeLink = screen.getByRole("link", { name: /voltar ao início/i });
      expect(homeLink).toHaveAttribute("href", "/");

      const privacyLink = screen.getByRole("link", {
        name: /política de privacidade/i,
      });
      expect(privacyLink).toHaveAttribute("href", "/privacidade");
    });
  });

  describe("/privacidade", () => {
    it("exports metadata with title and description", () => {
      expect(privacidadeMetadata.title).toBeTruthy();
      expect(privacidadeMetadata.description).toBeTruthy();
    });

    it("covers LGPD, 30-day draft retention, optional AI/audio consent, private reactions, data deletion, and cookies", () => {
      render(<PrivacidadePage />);

      expect(
        screen.getByRole("heading", {
          level: 1,
          name: /política de privacidade/i,
        })
      ).toBeInTheDocument();

      // LGPD & 30-day unpaid draft retention
      expect(screen.getAllByText(/LGPD/i).length).toBeGreaterThanOrEqual(1);
      expect(
        screen.getByText(/rascunhos não pagos.*30 dias/i)
      ).toBeInTheDocument();

      // Optional AI & audio transcription with explicit consent & no third-party training
      expect(
        screen.getByText(/não são usados para treinar modelos de terceiros/i)
      ).toBeInTheDocument();

      // Audio recordings ("Conte por áudio") and private reactions
      expect(screen.getByText(/Conte por áudio/i)).toBeInTheDocument();
      expect(
        screen.getByText(/visíveis apenas ao criador/i)
      ).toBeInTheDocument();

      // Data deletion and measurement/ads cookies only after consent
      expect(
        screen.getAllByText(/exclusão de dados/i).length
      ).toBeGreaterThanOrEqual(1);
      expect(
        screen.getByText(/cookies.*apenas após.*consentimento/i)
      ).toBeInTheDocument();

      // Navigation links
      const homeLink = screen.getByRole("link", { name: /voltar ao início/i });
      expect(homeLink).toHaveAttribute("href", "/");

      const termsLink = screen.getByRole("link", { name: /termos de uso/i });
      expect(termsLink).toHaveAttribute("href", "/termos");
    });
  });
});
