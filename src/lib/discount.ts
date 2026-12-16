export interface ActiveDiscount {
  percent: number;
  expiresAtIso: string | null;
}

/**
 * Returns the active discount if `discountPercent` is within 1..90 and
 * `discountExpiresAt` is either unset or still in the future.
 */
export function getActiveDiscount(
  discountPercent: number | null | undefined,
  discountExpiresAt: Date | string | null | undefined,
  nowMs: number = Date.now()
): ActiveDiscount | null {
  if (
    typeof discountPercent !== "number" ||
    !Number.isFinite(discountPercent) ||
    discountPercent < 1 ||
    discountPercent > 90
  ) {
    return null;
  }

  if (discountExpiresAt) {
    const expDate =
      discountExpiresAt instanceof Date
        ? discountExpiresAt
        : new Date(discountExpiresAt);
    if (Number.isNaN(expDate.getTime()) || expDate.getTime() <= nowMs) {
      return null;
    }
    return {
      percent: Math.round(discountPercent),
      expiresAtIso: expDate.toISOString(),
    };
  }

  return {
    percent: Math.round(discountPercent),
    expiresAtIso: null,
  };
}

/**
 * Applies a percentage discount to a base price in cents, keeping a minimum
 * Pix amount of 100 cents (R$ 1,00).
 */
export function applyDiscountCents(
  basePriceCents: number,
  discountPercent: number
): number {
  const clamped = Math.max(0, Math.min(90, Math.round(discountPercent)));
  const discounted = Math.round((basePriceCents * (100 - clamped)) / 100);
  return Math.max(100, discounted);
}
