import { describe, it, expect } from "vitest";
import {
  PLANS,
  getPlan,
  getEffectivePlan,
  getUpgradePriceCents,
  computeEditUntil,
  validateStoryAgainstPlan,
} from "./plans";

describe("plans", () => {
  it("pins exact prices and limits from spec §7", () => {
    expect(PLANS.essencial.priceCents).toBe(1990);
    expect(PLANS.essencial.maxMoments).toBe(5);
    expect(PLANS.essencial.maxPhotos).toBe(10);
    expect(PLANS.essencial.maxThemes).toBe(2);
    expect(PLANS.essencial.editWindowDays).toBe(30);
    expect(PLANS.essencial.allowMusic).toBe(false);
    expect(PLANS.essencial.allowSurpriseMode).toBe(false);
    expect(PLANS.essencial.allowScheduledDelivery).toBe(true);
    expect(PLANS.essencial.allowOpenAlert).toBe(true);
    expect(PLANS.essencial.allowAudioOrVideoMoments).toBe(false);
    expect(PLANS.essencial.allowTellByAudio).toBe(false);
    expect(PLANS.essencial.allowSealedMoments).toBe(false);
    expect(PLANS.essencial.allowReaction).toBe(false);
    expect(PLANS.essencial.aiRewritesLimit).toBe(0);
    expect(PLANS.essencial.aiMagicDraftsLimit).toBe(0);
    expect(PLANS.essencial.aiArcLimit).toBe(0);

    expect(PLANS.completo.priceCents).toBe(3490);
    expect(PLANS.completo.highlighted).toBe(true);
    expect(PLANS.completo.maxMoments).toBe(50);
    expect(PLANS.completo.maxPhotos).toBe(30);
    expect(PLANS.completo.maxThemes).toBeNull();
    expect(PLANS.completo.editWindowDays).toBeNull();
    expect(PLANS.completo.allowMusic).toBe(true);
    expect(PLANS.completo.allowSurpriseMode).toBe(true);
    expect(PLANS.completo.allowAudioOrVideoMoments).toBe(false);
    expect(PLANS.completo.allowSealedMoments).toBe(false);
    expect(PLANS.completo.allowReaction).toBe(false);
    expect(PLANS.completo.aiRewritesLimit).toBe(20);
    expect(PLANS.completo.aiMagicDraftsLimit).toBe(3);
    expect(PLANS.completo.aiArcLimit).toBe(5);

    expect(PLANS.inesquecivel.priceCents).toBe(5990);
    expect(PLANS.inesquecivel.maxMoments).toBeNull();
    expect(PLANS.inesquecivel.maxPhotos).toBe(30);
    expect(PLANS.inesquecivel.maxThemes).toBeNull();
    expect(PLANS.inesquecivel.editWindowDays).toBeNull();
    expect(PLANS.inesquecivel.allowMusic).toBe(true);
    expect(PLANS.inesquecivel.allowSurpriseMode).toBe(true);
    expect(PLANS.inesquecivel.allowAudioOrVideoMoments).toBe(true);
    expect(PLANS.inesquecivel.allowTellByAudio).toBe(true);
    expect(PLANS.inesquecivel.allowSealedMoments).toBe(true);
    expect(PLANS.inesquecivel.allowReaction).toBe(true);
    expect(PLANS.inesquecivel.aiRewritesLimit).toBe(60);
    expect(PLANS.inesquecivel.aiMagicDraftsLimit).toBe(5);
    expect(PLANS.inesquecivel.aiArcLimit).toBe(10);
  });

  it("retrieves plan definition via getPlan", () => {
    expect(getPlan("essencial")).toBe(PLANS.essencial);
    expect(getPlan("completo")).toBe(PLANS.completo);
    expect(getPlan("inesquecivel")).toBe(PLANS.inesquecivel);
  });

  it("computes upgrade price difference and rejects downgrades or same-plan upgrades", () => {
    expect(getUpgradePriceCents("essencial", "completo")).toBe(1500);
    expect(getUpgradePriceCents("essencial", "inesquecivel")).toBe(4000);
    expect(getUpgradePriceCents("completo", "inesquecivel")).toBe(2500);
    expect(() => getUpgradePriceCents("completo", "essencial")).toThrow();
    expect(() => getUpgradePriceCents("inesquecivel", "completo")).toThrow();
    expect(() => getUpgradePriceCents("completo", "completo")).toThrow();
  });

  it("returns highest approved plan as effective plan", () => {
    expect(getEffectivePlan([])).toBeNull();
    expect(getEffectivePlan(["essencial"])).toBe("essencial");
    expect(getEffectivePlan(["essencial", "completo"])).toBe("completo");
    expect(getEffectivePlan(["inesquecivel", "essencial"])).toBe(
      "inesquecivel"
    );
  });

  it("computes 30-day edit window for essencial and null (forever) for completo/inesquecivel", () => {
    const paidAt = new Date("2026-12-07T12:00:00Z");
    expect(computeEditUntil("essencial", paidAt)?.toISOString()).toBe(
      "2027-01-06T12:00:00.000Z"
    );
    expect(computeEditUntil("completo", paidAt)).toBeNull();
    expect(computeEditUntil("inesquecivel", paidAt)).toBeNull();
  });

  it("reports structured excess without truncating when draft exceeds essencial", () => {
    const excess = validateStoryAgainstPlan(
      {
        momentCount: 7,
        photoCount: 14,
        themeIndexInOccasion: 2,
        hasMusic: true,
        hasAudioOrVideoMoment: false,
        hasSealedMoment: false,
      },
      "essencial"
    );
    expect(excess.map((e) => e.kind)).toEqual([
      "MOMENTS",
      "PHOTOS",
      "THEME",
      "MUSIC",
    ]);
    expect(excess).toEqual([
      { kind: "MOMENTS", current: 7, limit: 5, requiredPlan: "completo" },
      { kind: "PHOTOS", current: 14, limit: 10, requiredPlan: "completo" },
      { kind: "THEME", current: 3, limit: 2, requiredPlan: "completo" },
      { kind: "MUSIC", current: true, limit: false, requiredPlan: "completo" },
    ]);
  });

  it("requires inesquecivel for AUDIO_VIDEO and SEALED moments", () => {
    const excessEssencial = validateStoryAgainstPlan(
      {
        momentCount: 3,
        photoCount: 5,
        themeIndexInOccasion: 0,
        hasMusic: false,
        hasAudioOrVideoMoment: true,
        hasSealedMoment: true,
      },
      "essencial"
    );
    expect(excessEssencial).toEqual([
      {
        kind: "AUDIO_VIDEO",
        current: true,
        limit: false,
        requiredPlan: "inesquecivel",
      },
      {
        kind: "SEALED",
        current: true,
        limit: false,
        requiredPlan: "inesquecivel",
      },
    ]);

    const excessCompleto = validateStoryAgainstPlan(
      {
        momentCount: 20,
        photoCount: 25,
        themeIndexInOccasion: 3,
        hasMusic: true,
        hasAudioOrVideoMoment: true,
        hasSealedMoment: true,
      },
      "completo"
    );
    expect(excessCompleto.map((e) => e.kind)).toEqual(["AUDIO_VIDEO", "SEALED"]);
    expect(excessCompleto.every((e) => e.requiredPlan === "inesquecivel")).toBe(
      true
    );

    const excessInesquecivel = validateStoryAgainstPlan(
      {
        momentCount: 60,
        photoCount: 30,
        themeIndexInOccasion: 4,
        hasMusic: true,
        hasAudioOrVideoMoment: true,
        hasSealedMoment: true,
      },
      "inesquecivel"
    );
    expect(excessInesquecivel).toEqual([]);
  });

  it("allows stories exactly at plan boundaries and handles limits above completo", () => {
    expect(
      validateStoryAgainstPlan(
        {
          momentCount: 5,
          photoCount: 10,
          themeIndexInOccasion: 1,
          hasMusic: false,
          hasAudioOrVideoMoment: false,
          hasSealedMoment: false,
        },
        "essencial"
      )
    ).toEqual([]);

    const aboveCompleto = validateStoryAgainstPlan(
      {
        momentCount: 51,
        photoCount: 31,
        themeIndexInOccasion: 3,
        hasMusic: true,
        hasAudioOrVideoMoment: false,
        hasSealedMoment: false,
      },
      "completo"
    );
    expect(aboveCompleto).toEqual([
      { kind: "MOMENTS", current: 51, limit: 50, requiredPlan: "inesquecivel" },
      { kind: "PHOTOS", current: 31, limit: 30, requiredPlan: null },
    ]);
  });
});
