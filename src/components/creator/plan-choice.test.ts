import { describe, expect, it } from "vitest";
import type { StoryPlanCheckInput } from "@/lib/plans";
import {
  adjustTargetFor,
  buildPlanCheckInput,
  choosePlan,
  countStoryPhotos,
} from "./plan-choice";

const EMPTY: StoryPlanCheckInput = {
  momentCount: 0,
  photoCount: 0,
  themeIndexInOccasion: 0,
  hasMusic: false,
  hasAudioOrVideoMoment: false,
  hasSealedMoment: false,
};

describe("plan-choice", () => {
  it("buildPlanCheckInput espelha o servidor", () => {
    const input = buildPlanCheckInput({
      moments: [
        { kind: "STANDARD", photoUrl: "https://x/1.jpg" },
        { kind: "SEALED" },
      ],
      photoCount: 4,
      themeId: "tema-inexistente",
      occasionThemes: ["classico", "polaroid", "cinema"],
      musicUrl: "  ",
    });
    expect(input).toEqual({
      momentCount: 2,
      photoCount: 4,
      themeIndexInOccasion: 0,
      hasMusic: false,
      hasAudioOrVideoMoment: false,
      hasSealedMoment: true,
    });

    const withMedia = buildPlanCheckInput({
      moments: [{ kind: "VIDEO" }],
      photoCount: 0,
      themeId: "cinema",
      occasionThemes: ["classico", "polaroid", "cinema"],
      musicUrl: "https://youtu.be/abc",
    });
    expect(withMedia.themeIndexInOccasion).toBe(2);
    expect(withMedia.hasMusic).toBe(true);
    expect(withMedia.hasAudioOrVideoMoment).toBe(true);
    expect(withMedia.hasSealedMoment).toBe(false);
  });

  it("countStoryPhotos soma fotos de momentos e da galeria (Media PHOTO)", () => {
    expect(
      countStoryPhotos(
        [{ photoUrl: "a" }, { photoUrl: null }, {}, { photoUrl: "b" }],
        3
      )
    ).toBe(5);
  });

  it("plano que comporta aplica direto", () => {
    expect(choosePlan({ ...EMPTY, momentCount: 3 }, "essencial")).toEqual({
      kind: "apply",
      planId: "essencial",
    });
  });

  it("excesso sugere o menor plano que cabe", () => {
    const result = choosePlan({ ...EMPTY, momentCount: 12 }, "essencial");
    expect(result.kind).toBe("warn");
    if (result.kind !== "warn") return;
    expect(result.chosen).toBe("essencial");
    expect(result.suggested).toBe("completo");
    expect(result.excesses.map((e) => e.kind)).toEqual(["MOMENTS"]);
  });

  it("vários excessos sugerem o maior requiredPlan", () => {
    const result = choosePlan(
      { ...EMPTY, momentCount: 12, hasSealedMoment: true },
      "essencial"
    );
    expect(result.kind).toBe("warn");
    if (result.kind !== "warn") return;
    expect(result.suggested).toBe("inesquecivel");
  });

  it("adjustTargetFor leva à etapa/sub-etapa do primeiro excesso", () => {
    const ex = (kind: "MOMENTS" | "PHOTOS" | "THEME" | "MUSIC" | "AUDIO_VIDEO" | "SEALED") => ({
      kind,
      current: 1,
      limit: 0,
      requiredPlan: null,
    });
    expect(adjustTargetFor([ex("MOMENTS"), ex("PHOTOS")])).toEqual({
      step: "momentos",
      subStep: "linha-do-tempo",
    });
    expect(adjustTargetFor([ex("AUDIO_VIDEO")])).toEqual({
      step: "momentos",
      subStep: "linha-do-tempo",
    });
    expect(adjustTargetFor([ex("SEALED")])).toEqual({
      step: "momentos",
      subStep: "linha-do-tempo",
    });
    expect(adjustTargetFor([ex("PHOTOS")])).toEqual({
      step: "momentos",
      subStep: "galeria",
    });
    expect(adjustTargetFor([ex("THEME")])).toEqual({ step: "aparencia" });
    expect(adjustTargetFor([ex("MUSIC")])).toEqual({ step: "aparencia" });
  });
});
