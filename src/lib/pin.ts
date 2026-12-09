import "server-only";
import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";

export const PIN_REGEX = /^\d{4,6}$/;
export const PIN_UNLOCK_TTL_SECONDS = 60 * 60 * 24; // 24 hours

const PIN_HASH_PREFIX = "scrypt";
const SALT_BYTES = 16;
const DERIVED_KEY_BYTES = 32;
const HEX_REGEX = /^[0-9a-f]+$/i;

export interface PinCookieOptions {
  httpOnly: true;
  sameSite: "lax";
  secure: boolean;
  path: "/";
  maxAge: number;
}

export function getPinCookieOptions(
  maxAgeSeconds: number = PIN_UNLOCK_TTL_SECONDS
): PinCookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

/**
 * Hashes a 4-6 digit story PIN with a random 16-byte salt and scrypt.
 * Format: `scrypt:<saltHex>:<hashHex>`
 */
export function hashStoryPin(pin: string): string {
  if (!PIN_REGEX.test(pin)) {
    throw new Error("Story PIN must be 4 to 6 numeric digits");
  }

  const salt = randomBytes(SALT_BYTES);
  const derived = scryptSync(pin, salt, DERIVED_KEY_BYTES);
  return `${PIN_HASH_PREFIX}:${salt.toString("hex")}:${derived.toString("hex")}`;
}

/**
 * Verifies a 4-6 digit PIN against a stored `scrypt:<saltHex>:<hashHex>` hash
 * using constant-time comparison.
 */
export function verifyStoryPin(pin: string, storedHash: string): boolean {
  if (!PIN_REGEX.test(pin) || !storedHash || typeof storedHash !== "string") {
    return false;
  }

  const parts = storedHash.split(":");
  if (parts.length !== 3) {
    return false;
  }

  const [prefix, saltHex, hashHex] = parts;
  if (
    prefix !== PIN_HASH_PREFIX ||
    !saltHex ||
    !hashHex ||
    saltHex.length !== SALT_BYTES * 2 ||
    hashHex.length !== DERIVED_KEY_BYTES * 2 ||
    !HEX_REGEX.test(saltHex) ||
    !HEX_REGEX.test(hashHex)
  ) {
    return false;
  }

  const salt = Buffer.from(saltHex, "hex");
  const expectedHash = Buffer.from(hashHex, "hex");
  const candidateHash = scryptSync(pin, salt, expectedHash.length);

  if (candidateHash.length !== expectedHash.length) {
    return false;
  }

  return timingSafeEqual(candidateHash, expectedHash);
}

/**
 * Returns the sanitized cookie name for a story's PIN unlock cookie.
 */
export function getPinCookieName(shortCode: string): string {
  const sanitized = shortCode.trim().replace(/[^a-zA-Z0-9_-]/g, "");
  return `recordarme_pin_${sanitized}`;
}

function getPinSigningSecret(): string {
  const secret =
    process.env.SESSION_SECRET?.trim() ||
    process.env.DRAFT_SESSION_SECRET?.trim();
  if (!secret) {
    throw new Error(
      "SESSION_SECRET or DRAFT_SESSION_SECRET environment variable is required"
    );
  }
  return secret;
}

function computePinTokenSignature(
  encodedPayload: string,
  secret: string
): string {
  return createHmac("sha256", secret)
    .update(`pin-unlock:${encodedPayload}`)
    .digest("base64url");
}

/**
 * Signs a short-lived (24h) HMAC-SHA256 unlock token bound to a single storyId.
 */
export function signPinUnlockToken(
  storyId: string,
  nowMs: number = Date.now()
): string {
  if (!storyId || storyId.trim().length === 0) {
    throw new Error("storyId must be a non-empty string");
  }

  const secret = getPinSigningSecret();
  const payload = JSON.stringify({
    sid: storyId,
    exp: nowMs + PIN_UNLOCK_TTL_SECONDS * 1000,
  });
  const encodedPayload = Buffer.from(payload, "utf8").toString("base64url");
  const signature = computePinTokenSignature(encodedPayload, secret);
  return `${encodedPayload}.${signature}`;
}

/**
 * Verifies a signed PIN unlock token against `expectedStoryId` and checks expiry
 * using constant-time HMAC comparison.
 */
export function verifyPinUnlockToken(
  token: string | undefined | null,
  expectedStoryId: string,
  nowMs: number = Date.now()
): boolean {
  if (
    !token ||
    typeof token !== "string" ||
    !expectedStoryId ||
    expectedStoryId.trim().length === 0
  ) {
    return false;
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return false;
  }

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) {
    return false;
  }

  let secret: string;
  try {
    secret = getPinSigningSecret();
  } catch {
    return false;
  }

  const expectedSig = computePinTokenSignature(encodedPayload, secret);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  if (!timingSafeEqual(providedBuf, expectedBuf)) {
    return false;
  }

  try {
    const raw = Buffer.from(encodedPayload, "base64url").toString("utf8");
    const parsed = JSON.parse(raw) as { sid?: unknown; exp?: unknown };
    return (
      typeof parsed.sid === "string" &&
      parsed.sid === expectedStoryId &&
      typeof parsed.exp === "number" &&
      parsed.exp > nowMs
    );
  } catch {
    return false;
  }
}
