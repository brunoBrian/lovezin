import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_SESSION_COOKIE = "recordarme_admin_session";
const ADMIN_SESSION_MAX_AGE_SECONDS = 60 * 60 * 12; // 12 hours

export function normalizeCpf(value: string): string {
  return value.replace(/\D/g, "");
}

function getAdminSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.trim().length === 0) {
    throw new Error("SESSION_SECRET environment variable is required");
  }
  return secret;
}

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a, "utf8").digest();
  const hashB = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(hashA, hashB);
}

export function isAdminEnvConfigured(): boolean {
  const envCpf = normalizeCpf(process.env.ADMIN_CPF ?? "");
  const envPassword = process.env.ADMIN_PASSWORD ?? "";
  return envCpf.length === 11 && envPassword.length > 0;
}

/**
 * Verifies admin CPF + password against `ADMIN_CPF` and `ADMIN_PASSWORD` env vars
 * using constant-time SHA-256 comparisons.
 */
export function verifyAdminCredentials(cpf: string, password: string): boolean {
  if (!isAdminEnvConfigured()) {
    return false;
  }

  const normalizedInputCpf = normalizeCpf(cpf);
  const expectedCpf = normalizeCpf(process.env.ADMIN_CPF ?? "");
  const expectedPassword = process.env.ADMIN_PASSWORD ?? "";

  if (normalizedInputCpf.length !== 11 || password.length === 0) {
    return false;
  }

  const cpfMatch = safeEqualStrings(normalizedInputCpf, expectedCpf);
  const passMatch = safeEqualStrings(password, expectedPassword);
  return cpfMatch && passMatch;
}

function computeSignature(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`admin:${encodedPayload}`)
    .digest("base64url");
}

export function signAdminSessionToken(nowMs: number = Date.now()): string {
  const secret = getAdminSecret();
  const payload = JSON.stringify({
    role: "admin",
    exp: nowMs + ADMIN_SESSION_MAX_AGE_SECONDS * 1000,
  });
  const encodedPayload = Buffer.from(payload, "utf8").toString("base64url");
  const sig = computeSignature(encodedPayload, secret);
  return `${encodedPayload}.${sig}`;
}

export function verifyAdminSessionToken(
  token: string | undefined | null,
  nowMs: number = Date.now()
): boolean {
  if (!token || typeof token !== "string") {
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
    secret = getAdminSecret();
  } catch {
    return false;
  }

  const expectedSig = computeSignature(encodedPayload, secret);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return false;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8")
    ) as { role?: unknown; exp?: unknown };
    return (
      parsed.role === "admin" &&
      typeof parsed.exp === "number" &&
      parsed.exp > nowMs
    );
  } catch {
    return false;
  }
}

export function getAdminCookieOptions() {
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
  };
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSessionToken(token);
}
