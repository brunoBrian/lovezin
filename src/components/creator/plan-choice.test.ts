import { describe, expect, it } from "vitest";
import type { StoryPlanCheckInput } from "@/lib/plans";
import {
  adjustTargetFor,
  buildPlanCheckInput,
  choosePlan,
  countStoryPhotos,
  describeExcess,
  galleryOverLimitFrom,
  momentsOverLimitFrom,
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

  it("sugere o menor plano que comporta a história inteira", () => {
    // 6 momentos (Essencial: 5) e 40 fotos (Completo: 30) → só o Inesquecível
    // comporta tudo, mesmo que o excesso de momentos peça só o Completo.
    const result = choosePlan(
      { ...EMPTY, momentCount: 6, photoCount: 40 },
      "essencial"
    );
    expect(result.kind).toBe("warn");
    if (result.kind !== "warn") return;
    expect(result.suggested).toBe("inesquecivel");
  });

  it("sem plano que comporte, suggested é null", () => {
    const result = choosePlan(
      { ...EMPTY, momentCount: 6, photoCount: 60 },
      "essencial"
    );
    expect(result.kind).toBe("warn");
    if (result.kind !== "warn") return;
    expect(result.suggested).toBeNull();

    const top = choosePlan({ ...EMPTY, photoCount: 60 }, "inesquecivel");
    expect(top.kind).toBe("warn");
    if (top.kind !== "warn") return;
    expect(top.suggested).toBeNull();
  });

  it("describeExcess descreve o excesso no plano", () => {
    expect(
      describeExcess(
        { kind: "MOMENTS", current: 7, limit: 5, requiredPlan: "completo" },
        "essencial"
      )
    ).toBe("Sua história tem 7 momentos (o plano Essencial permite até 5).");
  });

  it("momentsOverLimitFrom marca a partir do limite do plano", () => {
    expect(momentsOverLimitFrom(7, 5)).toBe(5);
    expect(momentsOverLimitFrom(5, 5)).toBeNull();
    expect(momentsOverLimitFrom(40, null)).toBeNull();
  });

  it("galleryOverLimitFrom conta fotos de momentos primeiro", () => {
    const moments = [{ photoUrl: "a" }, { photoUrl: null }, { photoUrl: "b" }];
    // 2 fotos em momentos + 15 na galeria = 17 > 15 → galeria a partir do 13º
    expect(galleryOverLimitFrom(moments, 15, 15)).toBe(13);
    // 2 + 13 = 15 → nada fora
    expect(galleryOverLimitFrom(moments, 13, 15)).toBeNull();
    // fotos de momentos já passam do limite → toda a galeria fica fora
    expect(galleryOverLimitFrom(moments, 3, 1)).toBe(0);
    expect(galleryOverLimitFrom(moments, 0, 1)).toBeNull();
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
