import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DRAFT_SESSION_COOKIE,
  getDraftSessionCookieOptions,
  signDraftToken,
  verifyDraftToken,
} from "./session";

const TEST_SECRET = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

describe("draft session token", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", TEST_SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("roundtrips storyId with signDraftToken and verifyDraftToken", () => {
    const storyId = "cm8x1y2z30000abcde1234567";
    const token = signDraftToken(storyId);

    expect(token).toContain(".");
    expect(verifyDraftToken(token)).toBe(storyId);
  });

  it("rejects a tampered payload", () => {
    const token = signDraftToken("story-original");
    const [, sig] = token.split(".");
    const tamperedPayload = Buffer.from("story-other", "utf8").toString("base64url");

    expect(verifyDraftToken(`${tamperedPayload}.${sig}`)).toBeNull();
  });

  it("rejects a tampered signature", () => {
    const token = signDraftToken("story-123");
    const [payload, sig] = token.split(".");
    const lastChar = sig?.slice(-1) === "a" ? "b" : "a";
    const tamperedSig = `${sig?.slice(0, -1)}${lastChar}`;

    expect(verifyDraftToken(`${payload}.${tamperedSig}`)).toBeNull();
  });

  it("rejects malformed, empty, or wrong-secret tokens", () => {
    expect(verifyDraftToken("")).toBeNull();
    expect(verifyDraftToken("not-a-valid-token")).toBeNull();
    expect(verifyDraftToken("a.b.c")).toBeNull();

    const token = signDraftToken("story-abc");
    vi.stubEnv("SESSION_SECRET", "different-secret-value-at-least-32-chars-long");
    expect(verifyDraftToken(token)).toBeNull();
  });

  it("throws when SESSION_SECRET is missing or storyId is empty", () => {
    vi.stubEnv("SESSION_SECRET", "");
    expect(() => signDraftToken("story-123")).toThrow(/SESSION_SECRET/i);

    vi.stubEnv("SESSION_SECRET", TEST_SECRET);
    expect(() => signDraftToken("")).toThrow();
  });

  it("exposes hardened cookie helpers", () => {
    expect(DRAFT_SESSION_COOKIE).toBe("recordarme_draft_session");

    vi.stubEnv("NODE_ENV", "development");
    const devOpts = getDraftSessionCookieOptions();
    expect(devOpts).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
    });
    expect(devOpts.maxAge).toBeGreaterThan(0);

    vi.stubEnv("NODE_ENV", "production");
    const prodOpts = getDraftSessionCookieOptions(3600);
    expect(prodOpts).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: 3600,
    });
  });
});
