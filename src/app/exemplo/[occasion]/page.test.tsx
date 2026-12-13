import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OCCASION_IDS } from "@/occasions";

const { notFoundMock } = vi.hoisted(() => ({
  notFoundMock: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({
  notFound: notFoundMock,
}));

import ExemploPage from "./page";

describe("ExemploPage (/exemplo/[occasion])", () => {
  beforeEach(() => {
    notFoundMock.mockClear();
  });

  it.each(OCCASION_IDS)(
    "renders SurpriseExperience and /criar/%s CTA link for occasion %s",
    async (occasionId) => {
      const element = await ExemploPage({
        params: Promise.resolve({ occasion: occasionId }),
      });
      render(element);

      // Top banner with CTA to create own story for this occasion
      const createLink = screen.getByRole("link", {
        name: /criar a minha história/i,
      });
      expect(createLink).toHaveAttribute("href", `/criar/${occasionId}`);

      const homeLink = screen.getByRole("link", {
        name: /voltar/i,
      });
      expect(homeLink).toHaveAttribute("href", "/");

      // SurpriseExperience renders Act 1 (Envelope) with "Romper o lacre" button
      expect(
        screen.getByRole("button", { name: /^romper o lacre$/i })
      ).toBeInTheDocument();
    }
  );

  it("calls notFound() for an invalid occasion slug", async () => {
    await expect(
      ExemploPage({
        params: Promise.resolve({ occasion: "invalido" }),
      })
    ).rejects.toThrow("NEXT_NOT_FOUND");

    expect(notFoundMock).toHaveBeenCalledTimes(1);
  });
});
