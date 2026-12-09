import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export const DRAFT_SESSION_COOKIE = "recordarme_draft_session";

const DEFAULT_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface DraftSessionCookieOptions {
  httpOnly: true;
  sameSite: "lax";
  secure: boolean;
  path: "/";
  maxAge: number;
}

export function getDraftSessionCookieOptions(
  maxAgeSeconds: number = DEFAULT_MAX_AGE_SECONDS
): DraftSessionCookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.trim().length === 0) {
    throw new Error("SESSION_SECRET environment variable is required");
  }
  return secret;
}

function computeSignature(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");
}

/**
 * Signs an anonymous draft storyId using HMAC-SHA256.
 * Format: `<base64url(storyId)>.<base64url(hmac)>`
 */
export function signDraftToken(storyId: string): string {
  if (!storyId || storyId.trim().length === 0) {
    throw new Error("storyId must be a non-empty string");
  }
  const secret = getSessionSecret();
  const encodedPayload = Buffer.from(storyId, "utf8").toString("base64url");
  const signature = computeSignature(encodedPayload, secret);
  return `${encodedPayload}.${signature}`;
}

/**
 * Verifies a signed draft token using constant-time HMAC comparison.
 * Returns the original `storyId` if valid, or `null` otherwise.
 */
export function verifyDraftToken(token: string): string | null {
  if (!token || typeof token !== "string") {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) {
    return null;
  }

  let secret: string;
  try {
    secret = getSessionSecret();
  } catch {
    return null;
  }

  const expectedSig = computeSignature(encodedPayload, secret);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (providedBuf.length !== expectedBuf.length) {
    return null;
  }

  if (!timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  const storyId = Buffer.from(encodedPayload, "base64url").toString("utf8");
  return storyId.length > 0 ? storyId : null;
}
