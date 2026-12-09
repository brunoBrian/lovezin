import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";

export type MagicTokenPurpose = "RESUME" | "EDIT";

const DEFAULT_RESUME_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const NON_EXPIRING_EDIT_DATE = new Date("2099-12-31T23:59:59.999Z");

export interface MagicTokenDb {
  accessToken: {
    create(args: {
      data: {
        storyId: string;
        email: string;
        tokenHash: string;
        purpose: MagicTokenPurpose;
        expiresAt: Date;
      };
      select?: { id: true };
    }): Promise<{ id: string }>;
    findUnique(args: {
      where: { tokenHash: string };
      include: { story: { select: { editUntil: true } } };
    }): Promise<{
      id: string;
      storyId: string;
      email: string;
      purpose: MagicTokenPurpose;
      expiresAt: Date;
      story: { editUntil: Date | null } | null;
    } | null>;
  };
}

export interface IssueMagicTokenParams {
  storyId: string;
  email: string;
  purpose: MagicTokenPurpose;
  expiresAt: Date | null;
}

export interface MagicTokenOptions {
  db?: MagicTokenDb;
  now?: Date;
}

/**
 * Computes the SHA-256 hex digest of a raw magic token.
 * Raw tokens are never stored in the database; only this hash is persisted.
 */
export function hashMagicToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

function resolveExpiresAt(
  purpose: MagicTokenPurpose,
  expiresAt: Date | null,
  now: Date
): Date {
  if (expiresAt !== null) {
    return expiresAt;
  }
  if (purpose === "EDIT") {
    return NON_EXPIRING_EDIT_DATE;
  }
  return new Date(now.getTime() + DEFAULT_RESUME_TTL_MS);
}

/**
 * Generates a 32-byte cryptographically random magic token (base64url),
 * persists only its SHA-256 hash in `AccessToken`, and returns `{ rawToken, id }`.
 */
export async function issueMagicToken(
  params: IssueMagicTokenParams,
  options?: MagicTokenOptions
): Promise<{ rawToken: string; id: string }> {
  const db: MagicTokenDb = options?.db ?? prisma;
  const now = options?.now ?? new Date();

  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = hashMagicToken(rawToken);
  const normalizedEmail = params.email.trim().toLowerCase();
  const expiresAt = resolveExpiresAt(params.purpose, params.expiresAt, now);

  const created = await db.accessToken.create({
    data: {
      storyId: params.storyId,
      email: normalizedEmail,
      tokenHash,
      purpose: params.purpose,
      expiresAt,
    },
    select: { id: true },
  });

  return { rawToken, id: created.id };
}

/**
 * Verifies a raw magic token against its stored SHA-256 hash, purpose,
 * expiration timestamp, and — for `EDIT` tokens — `story.editUntil`.
 */
export async function verifyMagicToken(
  rawToken: string,
  expectedPurpose: MagicTokenPurpose,
  options?: MagicTokenOptions
): Promise<{ storyId: string; email: string } | null> {
  if (!rawToken || rawToken.trim().length === 0) {
    return null;
  }

  const db: MagicTokenDb = options?.db ?? prisma;
  const now = options?.now ?? new Date();
  const tokenHash = hashMagicToken(rawToken);

  const record = await db.accessToken.findUnique({
    where: { tokenHash },
    include: {
      story: {
        select: { editUntil: true },
      },
    },
  });

  if (!record || !record.story) {
    return null;
  }

  if (record.purpose !== expectedPurpose) {
    return null;
  }

  if (record.expiresAt.getTime() <= now.getTime()) {
    return null;
  }

  if (
    expectedPurpose === "EDIT" &&
    record.story.editUntil !== null &&
    record.story.editUntil.getTime() <= now.getTime()
  ) {
    return null;
  }

  return {
    storyId: record.storyId,
    email: record.email,
  };
}
