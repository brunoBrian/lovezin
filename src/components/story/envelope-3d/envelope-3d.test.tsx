import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_IDS } from "@/themes";
import {
  applyEnvelopeAnimationState,
  createEnvelopeModel,
  getEnvelopePalette,
} from "./create-envelope-model";
import { Envelope3DCanvas } from "./envelope-3d-canvas";

describe("createEnvelopeModel (img2threejs procedural factory)", () => {
  it("builds an action-ready Three.js Group hierarchy with named pivots, sockets, and sculptRuntime metadata", () => {
    const model = createEnvelopeModel({
      themeId: "classico",
      enableCanvasTextures: false,
    });

    expect(model.root.name).toBe("envelope_root");
    expect(model.root.scale.toArray()).toEqual([1, 1, 1]);
    expect(model.pivots.envelopeBody.name).toBe("envelope_body_pivot");
    expect(model.pivots.topFlap.name).toBe("top_flap_hinge_pivot");
    expect(model.pivots.waxSeal.name).toBe("wax_seal_pivot");
    expect(model.pivots.letterCard.name).toBe("letter_card_pivot");

    expect(model.sockets.sealBreakSocket.name).toBe("socket_seal_break");
    expect(model.sockets.letterExitSocket.name).toBe("socket_letter_exit");
    expect(model.sockets.sparkleSocket.name).toBe("socket_sparkle_burst");

    expect(model.root.userData.sculptRuntime).toMatchObject({
      version: "img2threejs-v2",
      themeId: "classico",
      pivots: {
        topFlap: "top_flap_hinge_pivot",
        waxSeal: "wax_seal_pivot",
        letterCard: "letter_card_pivot",
      },
    });

    // Clean GPU resource disposal should not throw
    expect(() => model.dispose()).not.toThrow();
  });

  it("selo 3D traz o monograma R, não o coração", () => {
    const model = createEnvelopeModel({ themeId: "classico", enableCanvasTextures: false });
    expect(model.pivots.waxSeal.getObjectByName("wax_seal_embossed_monogram")).toBeDefined();
    expect(model.pivots.waxSeal.getObjectByName("wax_seal_embossed_heart")).toBeUndefined();
    model.dispose();
  });

  it("provides a valid color palette for all 11 Recordarme themes", () => {
    for (const themeId of THEME_IDS) {
      const palette = getEnvelopePalette(themeId);
      expect(palette.paper).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(palette.wax).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(palette.sparkle).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it("animates wax seal break -> top flap hinge -> letter card emergence across openProgress 0..1", () => {
    const model = createEnvelopeModel({
      themeId: "noite-estrelada",
      enableCanvasTextures: false,
    });

    // Closed / idle
    applyEnvelopeAnimationState(model, {
      openProgress: 0,
      elapsedSec: 0,
    });
    expect(model.pivots.waxSeal.visible).toBe(true);
    expect(model.pivots.topFlap.rotation.x).toBeCloseTo(0, 4);
    expect(model.pivots.letterCard.position.y).toBeCloseTo(-0.04, 4);

    // Mid-open: wax seal popped, sparkles visible, flap hinged open
    applyEnvelopeAnimationState(model, {
      openProgress: 0.45,
      elapsedSec: 0.5,
    });
    expect(model.pivots.waxSeal.visible).toBe(false);
    expect(model.pivots.topFlap.rotation.x).toBeLessThan(-1.5);
    expect(model.sparkles.material.opacity).toBeGreaterThan(0);

    // Fully open: flap completely open and letter emerged out of pocket
    applyEnvelopeAnimationState(model, {
      openProgress: 1,
      elapsedSec: 1.2,
    });
    expect(model.pivots.topFlap.rotation.x).toBeLessThan(-2.7);
    expect(model.pivots.letterCard.position.y).toBeGreaterThan(1.2);
    expect(model.sparkles.material.opacity).toBe(0);

    model.dispose();
  });

  it("suppresses idle floating and sparkles when reducedMotion is enabled", () => {
    const model = createEnvelopeModel({
      themeId: "jardim",
      enableCanvasTextures: false,
    });

    applyEnvelopeAnimationState(model, {
      openProgress: 0,
      elapsedSec: 1.23,
      pointerX: 0.9,
      pointerY: -0.7,
      reducedMotion: true,
    });
    expect(model.root.position.y).toBeCloseTo(0, 5);
    expect(model.root.rotation.y).toBeCloseTo(0, 5);

    applyEnvelopeAnimationState(model, {
      openProgress: 0.35,
      elapsedSec: 1.5,
      reducedMotion: true,
    });
    expect(model.sparkles.material.opacity).toBe(0);

    model.dispose();
  });
});

describe("Envelope3DCanvas", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("gracefully falls back to the SVG envelope in JSDOM (no WebGL) and supports click + keyboard open", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onEnvelopeClick = vi.fn();

    render(
      <Envelope3DCanvas
        themeId="classico"
        onEnvelopeClick={onEnvelopeClick}
        ariaLabel="Romper o lacre da carta para Ana & Lucas"
      />
    );

    const envelopeBtn = screen.getByRole("button", {
      name: /Romper o lacre da carta para Ana & Lucas/i,
    });
    expect(envelopeBtn).toBeInTheDocument();

    await user.click(envelopeBtn);
    expect(onEnvelopeClick).toHaveBeenCalledTimes(1);

    envelopeBtn.focus();
    await user.keyboard("{Enter}");
    expect(onEnvelopeClick).toHaveBeenCalledTimes(2);
  });

  it("envelope vetorial mostra o R na cor de realce do tema", () => {
    render(<Envelope3DCanvas themeId="galaxia" />);
    expect(screen.getByTestId("envelope-seal-monogram")).toHaveAttribute(
      "fill",
      "#C084FC"
    );
  });

  it("fires onOpenComplete when isOpening transitions to true", () => {
    const onOpenComplete = vi.fn();

    const { rerender } = render(
      <Envelope3DCanvas
        themeId="natalino"
        isOpening={false}
        durationMs={600}
        onOpenComplete={onOpenComplete}
      />
    );

    expect(onOpenComplete).not.toHaveBeenCalled();

    rerender(
      <Envelope3DCanvas
        themeId="natalino"
        isOpening={true}
        durationMs={600}
        onOpenComplete={onOpenComplete}
      />
    );

    act(() => {
      vi.advanceTimersByTime(700);
    });

    expect(onOpenComplete).toHaveBeenCalledTimes(1);
  });
});
