import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  normalizeCpf,
  signAdminSessionToken,
  verifyAdminCredentials,
  verifyAdminSessionToken,
} from "./admin-auth";

describe("admin-auth", () => {
  const originalEnv = {
    SESSION_SECRET: process.env.SESSION_SECRET,
    ADMIN_CPF: process.env.ADMIN_CPF,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
  };

  beforeEach(() => {
    process.env.SESSION_SECRET = "test-admin-secret-32-bytes-minimum!!";
    process.env.ADMIN_CPF = "123.456.789-01";
    process.env.ADMIN_PASSWORD = "super-secret-password";
  });

  afterEach(() => {
    process.env.SESSION_SECRET = originalEnv.SESSION_SECRET;
    process.env.ADMIN_CPF = originalEnv.ADMIN_CPF;
    process.env.ADMIN_PASSWORD = originalEnv.ADMIN_PASSWORD;
  });

  it("normalizes CPF formatting and validates credentials in constant time", () => {
    expect(normalizeCpf("123.456.789-01")).toBe("12345678901");
    expect(verifyAdminCredentials("12345678901", "super-secret-password")).toBe(
      true
    );
    expect(
      verifyAdminCredentials("123.456.789-01", "super-secret-password")
    ).toBe(true);
    expect(verifyAdminCredentials("12345678901", "wrong")).toBe(false);
    expect(verifyAdminCredentials("00000000000", "super-secret-password")).toBe(
      false
    );
  });

  it("signs, verifies, and rejects expired or tampered admin session tokens", () => {
    const now = 1_700_000_000_000;
    const token = signAdminSessionToken(now);

    expect(verifyAdminSessionToken(token, now + 1000)).toBe(true);
    expect(verifyAdminSessionToken(`${token}tampered`, now + 1000)).toBe(false);
    // Expired after 12h
    expect(verifyAdminSessionToken(token, now + 13 * 60 * 60 * 1000)).toBe(
      false
    );
  });
});
