import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { GalleryGrid, type GalleryImage } from "./gallery-lightbox";

const SAMPLE_IMAGES: GalleryImage[] = [
  { id: "p1", url: "/photo-1.jpg", alt: "Nosso primeiro passeio", unoptimized: true },
  { id: "p2", url: "/photo-2.jpg", alt: "Por do sol na praia", unoptimized: true },
  { id: "p3", url: "/photo-3.jpg", alt: "Viagem inesquecível", unoptimized: true },
];

describe("GalleryGrid (Coverflow 3D)", () => {
  it("centers side photos on click and navigates with next/prev controls", async () => {
    const user = userEvent.setup();
    render(<GalleryGrid images={SAMPLE_IMAGES} />);

    // Photo 1 starts centered
    expect(screen.getByRole("button", { name: /Abrir foto 1/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Centralizar foto 2/i })).toBeInTheDocument();

    // Clicking next centers photo 2
    await user.click(
      screen.getByRole("button", { name: /Próxima foto do coverflow/i })
    );
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Abrir foto 2/i })).toBeInTheDocument();
    });

    // Clicking side photo 3 centers it
    await user.click(
      screen.getByRole("button", { name: /Centralizar foto 3/i })
    );
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Abrir foto 3/i })).toBeInTheDocument();
    });
  });
});
