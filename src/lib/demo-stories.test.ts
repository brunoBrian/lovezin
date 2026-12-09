import { describe, expect, it } from "vitest";
import { listOccasions, OCCASION_IDS } from "@/occasions";
import { DEMO_STORIES, getDemoStory } from "./demo-stories";

function parseBrDate(value: string): Date {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) {
    throw new Error(`Expected DD/MM/YYYY date, received: "${value}"`);
  }
  const [, day, month, year] = match;
  return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
}

describe("demo-stories", () => {
  it("provides a complete demo story for every registered occasion", () => {
    const occasions = listOccasions();
    expect(occasions.length).toBe(OCCASION_IDS.length);

    for (const occasion of occasions) {
      const demo = DEMO_STORIES[occasion.id];
      expect(demo).toBeDefined();
      expect(demo.occasionId).toBe(occasion.id);
      expect(occasion.themes).toContain(demo.themeId);
      expect(demo.recipientNames.length).toBeGreaterThanOrEqual(
        occasion.fields.recipientNames.min
      );
      expect(demo.recipientNames.length).toBeLessThanOrEqual(
        occasion.fields.recipientNames.max
      );
      expect(demo.dedication.trim().length).toBeGreaterThan(20);
      expect(demo.moments.length).toBeGreaterThanOrEqual(3);

      // Moments must be ordered by position and chronologically coherent
      let previousDate: Date | null = null;
      demo.moments.forEach((moment, index) => {
        expect(moment.position).toBe(index);
        expect(moment.title.trim().length).toBeGreaterThan(0);
        expect(moment.text.trim().length).toBeGreaterThan(10);

        // Sealed moments don't require photo or date
        if (moment.kind === "SEALED") {
          expect(moment.isSealedLocked).toBe(true);
          expect(moment.unlockAtIso).toBeTruthy();
          return;
        }

        expect(moment.photoUrl).toMatch(
          /^https:\/\/images\.unsplash\.com\/photo-/
        );
        expect(moment.date).toBeTruthy();
        const currentDate = parseBrDate(moment.date!);
        if (previousDate) {
          expect(currentDate.getTime()).toBeGreaterThanOrEqual(
            previousDate.getTime()
          );
        }
        previousDate = currentDate;
      });

      // counterStartAt coherence
      if (occasion.counter.kind === "none") {
        expect(demo.counterStartAt).toBeNull();
      } else {
        expect(demo.counterStartAt).toBeTruthy();
        const startAt = new Date(demo.counterStartAt!);
        expect(Number.isNaN(startAt.getTime())).toBe(false);

        if (occasion.counter.kind !== "countdown") {
          const earliestMomentDate = parseBrDate(demo.moments[0]!.date!);
          expect(startAt.getTime()).toBeLessThanOrEqual(
            earliestMomentDate.getTime()
          );
        }
      }
    }
  });

  it("getDemoStory returns the story for valid ids and null for invalid ids", () => {
    expect(getDemoStory("casal")?.occasionId).toBe("casal");
    expect(getDemoStory("natal")?.occasionId).toBe("natal");
    expect(getDemoStory("invalido")).toBeNull();
    expect(getDemoStory("__proto__")).toBeNull();
  });
});
