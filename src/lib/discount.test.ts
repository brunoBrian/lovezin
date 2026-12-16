import { describe, expect, it } from "vitest";
import { applyDiscountCents, getActiveDiscount } from "./discount";

describe("discount helper", () => {
  it("returns active discount only when percentage is valid and not expired", () => {
    const now = new Date("2026-12-15T22:00:00Z").getTime();
    const future = new Date("2026-12-17T22:00:00Z");
    const past = new Date("2026-12-14T22:00:00Z");

    expect(getActiveDiscount(20, future, now)).toEqual({
      percent: 20,
      expiresAtIso: future.toISOString(),
    });
    expect(getActiveDiscount(20, past, now)).toBeNull();
    expect(getActiveDiscount(0, future, now)).toBeNull();
    expect(getActiveDiscount(null, future, now)).toBeNull();
  });

  it("applies percentage discount with R$ 1,00 minimum Pix floor", () => {
    expect(applyDiscountCents(3490, 20)).toBe(2792);
    expect(applyDiscountCents(1990, 10)).toBe(1791);
    expect(applyDiscountCents(150, 80)).toBe(100);
  });
});
