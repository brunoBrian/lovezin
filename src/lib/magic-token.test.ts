import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  hashMagicToken,
  issueMagicToken,
  verifyMagicToken,
  type MagicTokenDb,
} from "./magic-token";

interface StoredAccessToken {
  id: string;
  storyId: string;
  email: string;
  tokenHash: string;
  purpose: "RESUME" | "EDIT";
  expiresAt: Date;
  usedAt: Date | null;
}

function createInMemoryTokenDb(stories: Record<string, { editUntil: Date | null }>) {
  const rows: StoredAccessToken[] = [];
  let seq = 1;

  const db: MagicTokenDb = {
    accessToken: {
      async create({ data }) {
        const row: StoredAccessToken = {
          id: `tok_${seq++}`,
          storyId: data.storyId,
          email: data.email,
          tokenHash: data.tokenHash,
          purpose: data.purpose,
          expiresAt: data.expiresAt,
          usedAt: null,
        };
        rows.push(row);
        return { id: row.id };
      },
      async findUnique({ where }) {
        const found = rows.find((r) => r.tokenHash === where.tokenHash);
        if (!found) return null;
        const story = stories[found.storyId];
        if (!story) return null;
        return {
          ...found,
          story,
        };
      },
    },
  };

  return { db, rows };
}

describe("magic-token", () => {
  it("generates a 32-byte random token and stores only its SHA-256 hash in the DB", async () => {
    const { db, rows } = createInMemoryTokenDb({
      story_1: { editUntil: null },
    });

    const expiresAt = new Date("2027-01-01T00:00:00Z");
    const { rawToken, id } = await issueMagicToken(
      {
        storyId: "story_1",
        email: "  Maria@Example.COM ",
        purpose: "RESUME",
        expiresAt,
      },
      { db }
    );

    expect(id).toBeTruthy();
    // 32 random bytes encoded as base64url is 43 characters (or 64 chars if hex)
    const rawByteLen = Buffer.from(rawToken, "base64url").length;
    expect(rawByteLen).toBe(32);

    expect(rows).toHaveLength(1);
    const stored = rows[0]!;
    expect(stored.email).toBe("maria@example.com");
    expect(stored.tokenHash).not.toBe(rawToken);
    expect(stored.tokenHash).toBe(
      createHash("sha256").update(rawToken).digest("hex")
    );
    expect(stored.tokenHash).toBe(hashMagicToken(rawToken));
  });

  it("verifies a valid RESUME token and rejects tampered or unknown tokens", async () => {
    const { db } = createInMemoryTokenDb({
      story_1: { editUntil: null },
    });

    const now = new Date("2026-12-07T12:00:00Z");
    const expiresAt = new Date("2026-12-14T12:00:00Z");

    const { rawToken } = await issueMagicToken(
      {
        storyId: "story_1",
        email: "creator@example.com",
        purpose: "RESUME",
        expiresAt,
      },
      { db }
    );

    const valid = await verifyMagicToken(rawToken, "RESUME", { db, now });
    expect(valid).toEqual({
      storyId: "story_1",
      email: "creator@example.com",
    });

    const tampered = `${rawToken.slice(0, -1)}${rawToken.endsWith("a") ? "b" : "a"}`;
    expect(await verifyMagicToken(tampered, "RESUME", { db, now })).toBeNull();
    expect(await verifyMagicToken("", "RESUME", { db, now })).toBeNull();
  });

  it("rejects an expired token", async () => {
    const { db } = createInMemoryTokenDb({
      story_1: { editUntil: null },
    });

    const expiresAt = new Date("2026-12-07T11:59:59Z");
    const now = new Date("2026-12-07T12:00:00Z");

    const { rawToken } = await issueMagicToken(
      {
        storyId: "story_1",
        email: "creator@example.com",
        purpose: "RESUME",
        expiresAt,
      },
      { db }
    );

    expect(await verifyMagicToken(rawToken, "RESUME", { db, now })).toBeNull();
  });

  it("rejects when purpose does not match (RESUME token used as EDIT and vice versa)", async () => {
    const { db } = createInMemoryTokenDb({
      story_1: { editUntil: new Date("2027-01-01T00:00:00Z") },
    });

    const now = new Date("2026-12-07T12:00:00Z");
    const expiresAt = new Date("2026-12-20T12:00:00Z");

    const resume = await issueMagicToken(
      {
        storyId: "story_1",
        email: "creator@example.com",
        purpose: "RESUME",
        expiresAt,
      },
      { db }
    );

    const edit = await issueMagicToken(
      {
        storyId: "story_1",
        email: "creator@example.com",
        purpose: "EDIT",
        expiresAt,
      },
      { db }
    );

    expect(await verifyMagicToken(resume.rawToken, "EDIT", { db, now })).toBeNull();
    expect(await verifyMagicToken(edit.rawToken, "RESUME", { db, now })).toBeNull();
  });

  it("rejects EDIT token when story.editUntil has already passed (Review Focus #3)", async () => {
    const { db } = createInMemoryTokenDb({
      story_expired_edit: { editUntil: new Date("2026-12-01T00:00:00Z") },
      story_active_edit: { editUntil: new Date("2026-12-30T00:00:00Z") },
      story_unlimited_edit: { editUntil: null },
    });

    const now = new Date("2026-12-07T12:00:00Z");
    const tokenExpiresAt = new Date("2027-06-01T00:00:00Z");

    const expiredEdit = await issueMagicToken(
      {
        storyId: "story_expired_edit",
        email: "creator@example.com",
        purpose: "EDIT",
        expiresAt: tokenExpiresAt,
      },
      { db }
    );

    const activeEdit = await issueMagicToken(
      {
        storyId: "story_active_edit",
        email: "creator@example.com",
        purpose: "EDIT",
        expiresAt: tokenExpiresAt,
      },
      { db }
    );

    const unlimitedEdit = await issueMagicToken(
      {
        storyId: "story_unlimited_edit",
        email: "creator@example.com",
        purpose: "EDIT",
        expiresAt: null,
      },
      { db }
    );

    expect(
      await verifyMagicToken(expiredEdit.rawToken, "EDIT", { db, now })
    ).toBeNull();

    expect(
      await verifyMagicToken(activeEdit.rawToken, "EDIT", { db, now })
    ).toEqual({
      storyId: "story_active_edit",
      email: "creator@example.com",
    });

    expect(
      await verifyMagicToken(unlimitedEdit.rawToken, "EDIT", { db, now })
    ).toEqual({
      storyId: "story_unlimited_edit",
      email: "creator@example.com",
    });
  });

  it("defaults RESUME expiresAt to now + 30 days when expiresAt is null", async () => {
    const { db, rows } = createInMemoryTokenDb({
      story_1: { editUntil: null },
    });

    const now = new Date("2026-12-07T12:00:00Z");
    const expectedExpiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    await issueMagicToken(
      {
        storyId: "story_1",
        email: "creator@example.com",
        purpose: "RESUME",
        expiresAt: null,
      },
      { db, now }
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]!.expiresAt.getTime()).toBe(expectedExpiresAt.getTime());
  });
});
