import { describe, it, expect } from "vitest";
import { OCCASION_IDS, OccasionConfigSchema } from "./schema";
import { getOccasion, listOccasions } from "./index";
import { buildNarratorSystemPrompt } from "@/lib/ai/narrator";

describe("occasions registry", () => {
  it("lists all 6 occasions and validates every registered occasion against OccasionConfigSchema", () => {
    const all = listOccasions();
    expect(all).toHaveLength(7);
    expect(all.map((occ) => occ.id)).toEqual(
      expect.arrayContaining([...OCCASION_IDS])
    );
    for (const occ of all) {
      expect(() => OccasionConfigSchema.parse(occ)).not.toThrow();
      expect(occ.magicDraftQuestions).toHaveLength(5);
      expect(occ.momentSuggestions).toHaveLength(8);
      expect(occ.ai.tones).toHaveLength(4);
      expect(occ.ai.examples).toHaveLength(2);
    }
  });

  it("loads casal with time-together counter and at least 4 themes", () => {
    const casal = getOccasion("casal");
    expect(casal).not.toBeNull();
    expect(casal?.counter.kind).toBe("time-together");
    expect(casal?.themes.length).toBeGreaterThanOrEqual(4);
    expect(casal?.magicDraftQuestions).toHaveLength(5);
    expect(casal?.themes).toContain(casal?.defaultTheme);
  });

  it("returns null for unknown occasion id", () => {
    expect(getOccasion("inexistente")).toBeNull();
  });

  it("rejects an occasion whose defaultTheme is not in its themes list", () => {
    const casal = getOccasion("casal");
    expect(casal).not.toBeNull();
    const invalid = {
      ...casal,
      defaultTheme: "natalino",
    };
    expect(() => OccasionConfigSchema.parse(invalid)).toThrow();
  });

  it("rejects an occasion without exactly 5 magicDraftQuestions", () => {
    const casal = getOccasion("casal");
    expect(casal).not.toBeNull();
    const invalid = {
      ...casal,
      magicDraftQuestions: casal!.magicDraftQuestions.slice(0, 3),
    };
    expect(() => OccasionConfigSchema.parse(invalid)).toThrow();
  });

  it("rejects duplicate themes", () => {
    const casal = getOccasion("casal");
    expect(casal).not.toBeNull();
    const invalid = {
      ...casal,
      themes: ["classico", "classico"],
    };
    expect(() => OccasionConfigSchema.parse(invalid)).toThrow();
  });

  it("rejects duplicate IDs in interview, magicDraftQuestions, and ai.tones", () => {
    const casal = getOccasion("casal");
    expect(casal).not.toBeNull();

    const duplicateInterview = {
      ...casal,
      interview: [casal!.interview[0]!, { ...casal!.interview[0]! }],
    };
    expect(() => OccasionConfigSchema.parse(duplicateInterview)).toThrow();

    const duplicateMagic = {
      ...casal,
      magicDraftQuestions: [
        casal!.magicDraftQuestions[0]!,
        { ...casal!.magicDraftQuestions[0]! },
        casal!.magicDraftQuestions[2]!,
        casal!.magicDraftQuestions[3]!,
        casal!.magicDraftQuestions[4]!,
      ],
    };
    expect(() => OccasionConfigSchema.parse(duplicateMagic)).toThrow();

    const duplicateTones = {
      ...casal,
      ai: {
        ...casal!.ai,
        tones: [casal!.ai.tones[0]!, { ...casal!.ai.tones[0]! }],
      },
    };
    expect(() => OccasionConfigSchema.parse(duplicateTones)).toThrow();
  });

  it("requires every question in every occasion's interview to declare valid field and inputType", () => {
    const validFields = new Set([
      "recipientNames",
      "counterStartAt",
      "intro",
      "epilogue",
      "dedication",
      "creatorName",
    ]);
    const validInputTypes = new Set(["text", "textarea", "date"]);

    const all = listOccasions();
    expect(all).toHaveLength(7);

    for (const occ of all) {
      for (const question of occ.interview) {
        expect(question.field).toBeDefined();
        expect(validFields.has(question.field!)).toBe(true);
        expect(validInputTypes.has(question.inputType)).toBe(true);
      }
    }
  });

  it("configures maes and pais with single recipient, counter kind days-since, and no counterStartAt interview field", () => {
    for (const id of ["maes", "pais"] as const) {
      const occ = getOccasion(id);
      expect(occ).not.toBeNull();
      expect(occ?.fields.recipientNames.min).toBe(1);
      expect(occ?.fields.recipientNames.max).toBe(1);
      expect(occ?.counter.kind).toBe("days-since");
      expect(occ?.defaultTheme).toBe("classico");
      expect(
        occ?.interview.some((q) => q.field === "counterStartAt")
      ).toBe(false);
    }
  });

  it("configures natal with natalino as defaultTheme and first theme, countdown counter, and up to 6 recipients", () => {
    const natal = getOccasion("natal");
    expect(natal).not.toBeNull();
    expect(natal?.defaultTheme).toBe("natalino");
    expect(natal?.themes[0]).toBe("natalino");
    expect(natal?.counter.kind).toBe("countdown");
    expect(natal?.fields.recipientNames.min).toBe(1);
    expect(natal?.fields.recipientNames.max).toBe(6);
  });

  it("configures amizade with time-together counter and aniversario with age counter", () => {
    const amizade = getOccasion("amizade");
    expect(amizade).not.toBeNull();
    expect(amizade?.counter.kind).toBe("time-together");
    expect(amizade?.fields.recipientNames.min).toBe(1);
    expect(amizade?.fields.recipientNames.max).toBe(2);
    expect(amizade?.defaultTheme).toBe("polaroid");

    const aniversario = getOccasion("aniversario");
    expect(aniversario).not.toBeNull();
    expect(aniversario?.counter.kind).toBe("age");
    expect(aniversario?.fields.recipientNames.min).toBe(1);
    expect(aniversario?.fields.recipientNames.max).toBe(1);
    expect(aniversario?.defaultTheme).toBe("polaroid");
  });

  it("produces a distinct AI system prompt containing each occasion's narratorBrief", () => {
    const all = listOccasions();
    expect(all).toHaveLength(7);

    const prompts = new Set<string>();
    for (const occ of all) {
      const prompt = buildNarratorSystemPrompt(occ, occ.ai.tones[0]!);
      expect(prompt).toContain(occ.label);
      expect(prompt).toContain(occ.ai.narratorBrief);
      prompts.add(prompt);
    }

    expect(prompts.size).toBe(7);
  });
});
