export const CONSENT_COOKIE_NAME = "recordarme_consent";

export type ConsentStatus = "accepted" | "rejected";

const CONSENT_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

/**
 * Parses a raw cookie value into a valid `ConsentStatus`, or `null` if unset/invalid.
 */
export function parseConsentValue(
  raw: string | null | undefined
): ConsentStatus | null {
  if (raw === "accepted" || raw === "rejected") {
    return raw;
  }
  return null;
}

/**
 * Cookie options for persisting LGPD consent preference.
 * Readable on both server (`cookies()`) and client (`document.cookie`).
 */
export function getConsentCookieOptions() {
  return {
    httpOnly: false,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: CONSENT_MAX_AGE_SECONDS,
  };
}

/**
 * Reads the consent status from `document.cookie` in browser contexts.
 */
export function readClientConsent(): ConsentStatus | null {
  if (typeof document === "undefined") {
    return null;
  }

  const prefix = `${CONSENT_COOKIE_NAME}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      const value = trimmed.slice(prefix.length);
      return parseConsentValue(decodeURIComponent(value));
    }
  }

  return null;
}

/**
 * Returns `true` only when the user has explicitly accepted marketing/analytics cookies.
 */
export function hasMarketingConsent(): boolean {
  return readClientConsent() === "accepted";
}
