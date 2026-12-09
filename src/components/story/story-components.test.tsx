import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RelationshipCounter } from "./relationship-counter";
import { StoryView } from "./story-view";
import { YoutubeMusicFacade } from "./youtube-music-facade";

describe("YoutubeMusicFacade", () => {
  it("shows click-to-play facade then loads iframe with autoplay on click", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <YoutubeMusicFacade url="https://www.youtube.com/watch?v=dQw4w9WgXcQ" />
    );

    // Before click: no iframe, shows play button
    expect(container.querySelector("iframe")).toBeNull();
    const playBtn = screen.getByRole("button", { name: /tocar nossa música/i });
    expect(playBtn).toBeInTheDocument();

    // After click: iframe loads with autoplay
    await user.click(playBtn);
    const iframe = container.querySelector("iframe");
    expect(iframe).not.toBeNull();
    expect(iframe?.getAttribute("src")).toContain(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"
    );
    expect(iframe?.getAttribute("src")).toContain("autoplay=1");
  });

  it("renders nothing for an invalid or non-YouTube URL", () => {
    const { container } = render(
      <YoutubeMusicFacade url="https://open.spotify.com/track/123456" />
    );
    expect(container.firstChild).toBeNull();
  });
});

describe("RelationshipCounter", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-07T15:30:45Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders nothing when kind is 'none'", () => {
    const { container } = render(
      <RelationshipCounter
        kind="none"
        label="Sem contador"
        startAt="2022-06-12T00:00:00Z"
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("displays years, months and days when kind is 'time-together'", () => {
    render(
      <RelationshipCounter
        kind="time-together"
        label="Juntos há"
        startAt="2023-09-02T15:30:45Z"
      />
    );

    expect(screen.getByText("Juntos há")).toBeInTheDocument();
    expect(screen.getByText(/anos?/i)).toBeInTheDocument();
    expect(screen.getByText(/mes(?:es)?/i)).toBeInTheDocument();
    expect(screen.getByText(/dias?/i)).toBeInTheDocument();
    // 2023-09-02 -> 2026-12-07 = 3 anos, 3 meses, 5 dias
    expect(screen.getByTestId("counter-years")).toHaveTextContent("3");
    expect(screen.getByTestId("counter-months")).toHaveTextContent("3");
    expect(screen.getByTestId("counter-days")).toHaveTextContent("5");
  });

  it("supports days-since, age, and countdown kinds", () => {
    const { rerender } = render(
      <RelationshipCounter
        kind="days-since"
        label="Dias desde o começo"
        startAt="2026-11-27T15:30:45Z"
      />
    );
    expect(screen.getByTestId("counter-total-days")).toHaveTextContent("10");

    rerender(
      <RelationshipCounter
        kind="age"
        label="Idade"
        startAt="2020-12-07T00:00:00Z"
      />
    );
    expect(screen.getByTestId("counter-age-years")).toHaveTextContent("6");

    rerender(
      <RelationshipCounter
        kind="countdown"
        label="Contagem regressiva"
        startAt="2026-12-12T15:30:45Z"
      />
    );
    expect(screen.getByTestId("counter-days")).toHaveTextContent("5");
  });
});

describe("StoryView", () => {
  it("renders theme, recipient names, dedication, counter, music facade, and moments", () => {
    const { container } = render(
      <StoryView
        occasion={{
          id: "casal",
          label: "Casal",
          counter: { kind: "time-together", label: "Juntos há" },
        }}
        themeId="classico"
        recipientNames={["Ana", "Lucas"]}
        creatorName="Lucas"
        dedication="Cada dia ao seu lado é meu favorito."
        intro="Tudo começou num café."
        epilogue="Que venham muitos outros anos."
        counterStartAt="2023-06-12T00:00:00Z"
        musicUrl="https://youtu.be/dQw4w9WgXcQ"
        moments={[
          {
            id: "m1",
            position: 0,
            date: "Junho 2023",
            title: "Primeiro encontro",
            text: "Ficamos conversando até o café fechar.",
            transition: "E logo depois...",
            photoUrl: "https://storage.googleapis.com/bucket/stories/s1/photo/1.jpg",
          },
        ]}
      />
    );

    expect(container.querySelector('[data-theme="classico"]')).not.toBeNull();
    expect(screen.getByText("Ana & Lucas")).toBeInTheDocument();
    expect(screen.getByText("Cada dia ao seu lado é meu favorito.")).toBeInTheDocument();
    expect(screen.getByText("Primeiro encontro")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /tocar nossa música/i })).toBeInTheDocument();
    expect(container.querySelector("iframe")).toBeNull();
  });

  it("opens an accessible enlarged image modal on click and closes it", async () => {
    const user = userEvent.setup();

    render(
      <StoryView
        occasion={{
          id: "casal",
          label: "Casal",
          counter: { kind: "none", label: "" },
        }}
        themeId="classico"
        recipientNames={["Ana", "Lucas"]}
        dedication=""
        moments={[
          {
            id: "m1",
            position: 0,
            title: "Primeiro encontro",
            text: "Café da tarde.",
            photoUrl: "https://storage.googleapis.com/bucket/stories/s1/photo/1.jpg",
          },
        ]}
        galleryPhotos={[
          {
            id: "g1",
            url: "https://storage.googleapis.com/bucket/stories/s1/photo/2.jpg",
            alt: "Foto da galeria",
          },
        ]}
      />
    );

    const expandBtn = screen.getByRole("button", {
      name: /ampliar imagem: primeiro encontro/i,
    });
    await user.click(expandBtn);

    const closeBtn = await screen.findByRole("button", {
      name: /fechar imagem ampliada/i,
    });
    expect(closeBtn).toBeInTheDocument();

    await user.click(closeBtn);
    expect(
      screen.queryByRole("button", { name: /fechar imagem ampliada/i })
    ).not.toBeInTheDocument();
  });
});
