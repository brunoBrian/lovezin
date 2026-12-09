import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  getPinCookieName,
  hashStoryPin,
  PIN_REGEX,
  signPinUnlockToken,
  verifyPinUnlockToken,
  verifyStoryPin,
} from "./pin";

describe("story PIN hashing and unlock token helpers", () => {
  const originalSessionSecret = process.env.SESSION_SECRET;
  const originalDraftSecret = process.env.DRAFT_SESSION_SECRET;

  beforeEach(() => {
    process.env.SESSION_SECRET = "test-session-secret-for-pin-helpers-32b";
    delete process.env.DRAFT_SESSION_SECRET;
  });

  afterEach(() => {
    process.env.SESSION_SECRET = originalSessionSecret;
    process.env.DRAFT_SESSION_SECRET = originalDraftSecret;
  });

  it("hashes 4 to 6 digit PINs with a random salt using scrypt", () => {
    expect(PIN_REGEX.test("1234")).toBe(true);
    expect(PIN_REGEX.test("123456")).toBe(true);
    expect(PIN_REGEX.test("123")).toBe(false);
    expect(PIN_REGEX.test("1234567")).toBe(false);
    expect(PIN_REGEX.test("12ab")).toBe(false);

    const hashA = hashStoryPin("2468");
    const hashB = hashStoryPin("2468");

    expect(hashA).toMatch(/^scrypt:[0-9a-f]{32}:[0-9a-f]{64}$/);
    expect(hashB).toMatch(/^scrypt:[0-9a-f]{32}:[0-9a-f]{64}$/);
    expect(hashA).not.toBe(hashB);
  });

  it("rejects invalid PIN formats when hashing", () => {
    expect(() => hashStoryPin("123")).toThrow();
    expect(() => hashStoryPin("1234567")).toThrow();
    expect(() => hashStoryPin("abcd")).toThrow();
  });

  it("verifies matching PINs and rejects wrong PINs or malformed hashes", () => {
    const hash = hashStoryPin("042519");

    expect(verifyStoryPin("042519", hash)).toBe(true);
    expect(verifyStoryPin("042518", hash)).toBe(false);
    expect(verifyStoryPin("123", hash)).toBe(false);
    expect(verifyStoryPin("042519", "not-a-valid-hash")).toBe(false);
    expect(verifyStoryPin("042519", "scrypt:zzzz:zzzz")).toBe(false);
  });

  it("formats and sanitizes PIN cookie names per shortCode", () => {
    expect(getPinCookieName("abc12345")).toBe("recordarme_pin_abc12345");
    expect(getPinCookieName("  a-b_1/2?x  ")).toBe("recordarme_pin_a-b_12x");
  });

  it("signs and verifies PIN unlock tokens scoped to storyId and rejects tampered or expired tokens", () => {
    const now = Date.UTC(2026, 5, 1, 12, 0, 0);
    const token = signPinUnlockToken("story_pin_1", now);

    expect(verifyPinUnlockToken(token, "story_pin_1", now + 1000)).toBe(true);
    expect(verifyPinUnlockToken(token, "story_other", now + 1000)).toBe(false);

    // Tampered signature
    const [payload, sig] = token.split(".");
    const tamperedSig =
      sig!.slice(0, -1) + (sig!.endsWith("a") ? "b" : "a");
    expect(
      verifyPinUnlockToken(`${payload}.${tamperedSig}`, "story_pin_1", now + 1000)
    ).toBe(false);

    // Expired after 24h
    const after24h = now + 24 * 60 * 60 * 1000 + 1;
    expect(verifyPinUnlockToken(token, "story_pin_1", after24h)).toBe(false);
  });
});
