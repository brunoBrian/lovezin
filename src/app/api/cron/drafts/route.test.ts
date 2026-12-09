import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mswServer } from "@/test/msw/server";

interface MockStoryRecord {
  id: string;
  status: "DRAFT" | "AWAITING_PAYMENT" | "PAID";
  creatorEmail: string | null;
  recipientNames: string[];
  reminderSentAt: Date | null;
  updatedAt: Date;
  media: Array<{ storageKey: string }>;
}

interface MockAccessTokenRecord {
  id: string;
  storyId: string;
  email: string;
  tokenHash: string;
  purpose: "RESUME" | "EDIT";
  expiresAt: Date;
}

const { store, prismaMock, storageMock } = vi.hoisted(() => {
  const stories: MockStoryRecord[] = [];
  const accessTokens: MockAccessTokenRecord[] = [];

  const matchesStoryWhere = (
    story: MockStoryRecord,
    where: Record<string, unknown> = {}
  ): boolean => {
    if (typeof where.id === "string" && story.id !== where.id) {
      return false;
    }
    if (
      where.id &&
      typeof where.id === "object" &&
      "gt" in where.id &&
      typeof (where.id as { gt?: string }).gt === "string"
    ) {
      if (!(story.id > (where.id as { gt: string }).gt)) {
        return false;
      }
    }

    if (
      where.status &&
      typeof where.status === "object" &&
      "in" in where.status &&
      Array.isArray((where.status as { in?: string[] }).in)
    ) {
      if (!(where.status as { in: string[] }).in.includes(story.status)) {
        return false;
      }
    } else if (typeof where.status === "string" && story.status !== where.status) {
      return false;
    }

    if (
      where.creatorEmail &&
      typeof where.creatorEmail === "object" &&
      "not" in where.creatorEmail &&
      (where.creatorEmail as { not: null }).not === null
    ) {
      if (story.creatorEmail === null) {
        return false;
      }
    }

    if ("reminderSentAt" in where && where.reminderSentAt === null) {
      if (story.reminderSentAt !== null) {
        return false;
      }
    }

    if (where.updatedAt && typeof where.updatedAt === "object") {
      const updatedFilter = where.updatedAt as { lt?: Date; gte?: Date };
      if (
        updatedFilter.lt instanceof Date &&
        !(story.updatedAt.getTime() < updatedFilter.lt.getTime())
      ) {
        return false;
      }
      if (
        updatedFilter.gte instanceof Date &&
        !(story.updatedAt.getTime() >= updatedFilter.gte.getTime())
      ) {
        return false;
      }
    }

    return true;
  };

  const prismaMock = {
    story: {
      findMany: vi.fn(
        async (args?: {
          where?: Record<string, unknown>;
          take?: number;
          orderBy?: { id?: "asc" | "desc" };
        }) => {
          const filtered = stories.filter((s) =>
            matchesStoryWhere(s, args?.where ?? {})
          );
          if (args?.orderBy?.id === "asc") {
            filtered.sort((a, b) => a.id.localeCompare(b.id));
          }
          const sliced =
            typeof args?.take === "number"
              ? filtered.slice(0, args.take)
              : filtered;
          return sliced.map((s) => ({
            ...s,
            media: s.media.map((m) => ({ ...m })),
          }));
        }
      ),
      updateMany: vi.fn(
        async (args: {
          where: Record<string, unknown>;
          data: Partial<MockStoryRecord>;
        }) => {
          let count = 0;
          for (const story of stories) {
            if (matchesStoryWhere(story, args.where)) {
              Object.assign(story, {
                ...args.data,
                updatedAt:
                  args.data.updatedAt !== undefined
                    ? args.data.updatedAt
                    : new Date(),
              });
              count += 1;
            }
          }
          return { count };
        }
      ),
      update: vi.fn(
        async (args: {
          where: { id: string };
          data: Partial<MockStoryRecord>;
        }) => {
          const story = stories.find((s) => s.id === args.where.id);
          if (!story) {
            throw new Error(`Story not found: ${args.where.id}`);
          }
          Object.assign(story, {
            ...args.data,
            updatedAt:
              args.data.updatedAt !== undefined
                ? args.data.updatedAt
                : new Date(),
          });
          return story;
        }
      ),
      deleteMany: vi.fn(async (args: { where: Record<string, unknown> }) => {
        let count = 0;
        for (let i = stories.length - 1; i >= 0; i--) {
          if (matchesStoryWhere(stories[i]!, args.where)) {
            stories.splice(i, 1);
            count += 1;
          }
        }
        return { count };
      }),
    },
    accessToken: {
      create: vi.fn(
        async (args: {
          data: Omit<MockAccessTokenRecord, "id">;
        }) => {
          const record: MockAccessTokenRecord = {
            id: `tok_${accessTokens.length + 1}`,
            ...args.data,
          };
          accessTokens.push(record);
          return { id: record.id };
        }
      ),
    },
  };

  const storageMock = {
    createUploadUrl: vi.fn(),
    getPublicUrl: vi.fn(),
    getSignedReadUrl: vi.fn(),
    delete: vi.fn(async () => {}),
  };

  const store = {
    stories,
    accessTokens,
    reset() {
      stories.length = 0;
      accessTokens.length = 0;
    },
  };

  return { store, prismaMock, storageMock };
});

vi.mock("@/lib/db", () => ({
  prisma: prismaMock,
}));

vi.mock("@/lib/storage", () => ({
  getStorage: () => storageMock,
}));

import { GET, POST } from "./route";

const CRON_SECRET_VALUE = "cron_super_secret_test_token_12345";

function buildCronRequest(
  method: "GET" | "POST",
  authorization?: string
): NextRequest {
  const headers = new Headers();
  if (authorization !== undefined) {
    headers.set("authorization", authorization);
  }
  return new NextRequest("https://recordarme.com.br/api/cron/drafts", {
    method,
    headers,
  });
}

describe("/api/cron/drafts", () => {
  const originalEnv = {
    CRON_SECRET: process.env.CRON_SECRET,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL,
    APP_URL: process.env.APP_URL,
  };

  beforeEach(() => {
    process.env.CRON_SECRET = CRON_SECRET_VALUE;
    process.env.RESEND_API_KEY = "re_test_123456789";
    process.env.RESEND_FROM_EMAIL = "Recordarme <oi@recordarme.com.br>";
    process.env.APP_URL = "https://recordarme.com.br";
    store.reset();
    vi.clearAllMocks();
    storageMock.delete.mockImplementation(async () => {});
  });

  afterEach(() => {
    process.env.CRON_SECRET = originalEnv.CRON_SECRET;
    process.env.RESEND_API_KEY = originalEnv.RESEND_API_KEY;
    process.env.RESEND_FROM_EMAIL = originalEnv.RESEND_FROM_EMAIL;
    process.env.APP_URL = originalEnv.APP_URL;
  });

  it("returns HTTP 401 when Authorization header is missing, malformed, or secret does not match", async () => {
    const missingPost = await POST(buildCronRequest("POST"));
    expect(missingPost.status).toBe(401);

    const missingGet = await GET(buildCronRequest("GET"));
    expect(missingGet.status).toBe(401);

    const wrongScheme = await POST(
      buildCronRequest("POST", `Basic ${CRON_SECRET_VALUE}`)
    );
    expect(wrongScheme.status).toBe(401);

    const wrongLength = await POST(buildCronRequest("POST", "Bearer short"));
    expect(wrongLength.status).toBe(401);

    const wrongSecret = await GET(
      buildCronRequest(
        "GET",
        `Bearer ${"x".repeat(CRON_SECRET_VALUE.length)}`
      )
    );
    expect(wrongSecret.status).toBe(401);

    delete process.env.CRON_SECRET;
    const missingEnv = await POST(
      buildCronRequest("POST", `Bearer ${CRON_SECRET_VALUE}`)
    );
    expect(missingEnv.status).toBe(401);
  });

  it("supports both POST (EventBridge) and GET (Vercel Cron) when authorized", async () => {
    const postRes = await POST(
      buildCronRequest("POST", `Bearer ${CRON_SECRET_VALUE}`)
    );
    expect(postRes.status).toBe(200);
    expect(await postRes.json()).toEqual({ reminded: 0, deleted: 0 });

    const getRes = await GET(
      buildCronRequest("GET", `Bearer ${CRON_SECRET_VALUE}`)
    );
    expect(getRes.status).toBe(200);
    expect(await getRes.json()).toEqual({ reminded: 0, deleted: 0 });
  });

  it("sends 1 resume reminder for an inactive (>24h) draft with creatorEmail and sets reminderSentAt; second run does not resend", async () => {
    const sentEmails: Array<Record<string, unknown>> = [];
    mswServer.use(
      http.post("https://api.resend.com/emails", async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        sentEmails.push(body);
        return HttpResponse.json({ id: "email_cron_1" }, { status: 200 });
      })
    );

    const twentySixHoursAgo = new Date(Date.now() - 26 * 60 * 60 * 1000);
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);

    store.stories.push(
      {
        id: "story_abandoned_26h",
        status: "DRAFT",
        creatorEmail: "ana@example.com",
        recipientNames: ["Ana", "Lucas"],
        reminderSentAt: null,
        updatedAt: twentySixHoursAgo,
        media: [],
      },
      {
        id: "story_recent_2h",
        status: "DRAFT",
        creatorEmail: "recent@example.com",
        recipientNames: ["João"],
        reminderSentAt: null,
        updatedAt: twoHoursAgo,
        media: [],
      },
      {
        id: "story_no_email_26h",
        status: "AWAITING_PAYMENT",
        creatorEmail: null,
        recipientNames: ["Maria"],
        reminderSentAt: null,
        updatedAt: twentySixHoursAgo,
        media: [],
      }
    );

    const firstRes = await POST(
      buildCronRequest("POST", `Bearer ${CRON_SECRET_VALUE}`)
    );
    expect(firstRes.status).toBe(200);
    expect(await firstRes.json()).toEqual({ reminded: 1, deleted: 0 });

    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]!.to).toEqual(["ana@example.com"]);
    expect(String(sentEmails[0]!.html)).toMatch(
      /https:\/\/recordarme\.com\.br\/editar\?token=[^"&]+(?:&amp;|&)purpose=RESUME/
    );

    expect(store.accessTokens).toHaveLength(1);
    expect(store.accessTokens[0]).toMatchObject({
      storyId: "story_abandoned_26h",
      email: "ana@example.com",
      purpose: "RESUME",
    });

    const updatedStory = store.stories.find(
      (s) => s.id === "story_abandoned_26h"
    );
    expect(updatedStory?.reminderSentAt).toBeInstanceOf(Date);

    // Second run must NOT send again
    const secondRes = await GET(
      buildCronRequest("GET", `Bearer ${CRON_SECRET_VALUE}`)
    );
    expect(secondRes.status).toBe(200);
    expect(await secondRes.json()).toEqual({ reminded: 0, deleted: 0 });
    expect(sentEmails).toHaveLength(1);
  });

  it("releases reminderSentAt if Resend returns 500 so a subsequent cron run can retry", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const sentEmails: Array<Record<string, unknown>> = [];
    let attempt = 0;

    mswServer.use(
      http.post("https://api.resend.com/emails", async ({ request }) => {
        attempt += 1;
        if (attempt === 1) {
          return HttpResponse.json(
            {
              statusCode: 500,
              name: "application_error",
              message: "Resend temporary failure",
            },
            { status: 500 }
          );
        }
        const body = (await request.json()) as Record<string, unknown>;
        sentEmails.push(body);
        return HttpResponse.json({ id: "email_cron_retry" }, { status: 200 });
      })
    );

    const originalUpdatedAt = new Date(Date.now() - 26 * 60 * 60 * 1000);
    store.stories.push({
      id: "story_retry_26h",
      status: "AWAITING_PAYMENT",
      creatorEmail: "retry@example.com",
      recipientNames: ["Carla"],
      reminderSentAt: null,
      updatedAt: originalUpdatedAt,
      media: [],
    });

    const firstRes = await POST(
      buildCronRequest("POST", `Bearer ${CRON_SECRET_VALUE}`)
    );
    expect(firstRes.status).toBe(200);
    expect(await firstRes.json()).toEqual({ reminded: 0, deleted: 0 });
    expect(store.stories[0]!.reminderSentAt).toBeNull();
    expect(store.stories[0]!.updatedAt).toEqual(originalUpdatedAt);
    expect(sentEmails).toHaveLength(0);

    const secondRes = await POST(
      buildCronRequest("POST", `Bearer ${CRON_SECRET_VALUE}`)
    );
    expect(secondRes.status).toBe(200);
    expect(await secondRes.json()).toEqual({ reminded: 1, deleted: 0 });
    expect(store.stories[0]!.reminderSentAt).toBeInstanceOf(Date);
    expect(store.stories[0]!.updatedAt).toEqual(originalUpdatedAt);
    expect(sentEmails).toHaveLength(1);

    errorSpy.mockRestore();
  });

  it("deletes 31-day-old unpaid drafts from DB and calls storage.delete for all associated media (best-effort per file)", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const sentEmails: Array<Record<string, unknown>> = [];
    mswServer.use(
      http.post("https://api.resend.com/emails", async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        sentEmails.push(body);
        return HttpResponse.json({ id: "unexpected" }, { status: 200 });
      })
    );

    const thirtyOneDaysAgo = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);

    store.stories.push(
      {
        id: "story_old_draft_1",
        status: "DRAFT",
        creatorEmail: "old@example.com",
        recipientNames: ["Pedro"],
        reminderSentAt: null,
        updatedAt: thirtyOneDaysAgo,
        media: [
          { storageKey: "stories/story_old_draft_1/photo/a.jpg" },
          { storageKey: "stories/story_old_draft_1/audio/b.mp3" },
        ],
      },
      {
        id: "story_old_awaiting_2",
        status: "AWAITING_PAYMENT",
        creatorEmail: null,
        recipientNames: [],
        reminderSentAt: null,
        updatedAt: thirtyOneDaysAgo,
        media: [{ storageKey: "stories/story_old_awaiting_2/photo/c.png" }],
      }
    );

    // First storage deletion fails, remaining ones succeed
    storageMock.delete.mockRejectedValueOnce(new Error("Transient GCS error"));

    const res = await POST(
      buildCronRequest("POST", `Bearer ${CRON_SECRET_VALUE}`)
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ reminded: 0, deleted: 2 });

    // Must NOT remind a draft that is >= 30 days old
    expect(sentEmails).toHaveLength(0);

    // Both drafts removed from DB
    expect(store.stories).toHaveLength(0);

    // storage.delete called for every media file across both drafts
    expect(storageMock.delete).toHaveBeenCalledTimes(3);
    expect(storageMock.delete).toHaveBeenCalledWith(
      "stories/story_old_draft_1/photo/a.jpg"
    );
    expect(storageMock.delete).toHaveBeenCalledWith(
      "stories/story_old_draft_1/audio/b.mp3"
    );
    expect(storageMock.delete).toHaveBeenCalledWith(
      "stories/story_old_awaiting_2/photo/c.png"
    );

    errorSpy.mockRestore();
  });

  it("never touches a 60-day-old PAID story (no reminder, no deletion, no storage.delete)", async () => {
    const sentEmails: Array<Record<string, unknown>> = [];
    mswServer.use(
      http.post("https://api.resend.com/emails", async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        sentEmails.push(body);
        return HttpResponse.json({ id: "unexpected" }, { status: 200 });
      })
    );

    const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);

    store.stories.push({
      id: "story_paid_60d",
      status: "PAID",
      creatorEmail: "paid@example.com",
      recipientNames: ["Ana", "Lucas"],
      reminderSentAt: null,
      updatedAt: sixtyDaysAgo,
      media: [{ storageKey: "stories/story_paid_60d/photo/keep.jpg" }],
    });

    const res = await POST(
      buildCronRequest("POST", `Bearer ${CRON_SECRET_VALUE}`)
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ reminded: 0, deleted: 0 });

    expect(store.stories).toHaveLength(1);
    expect(store.stories[0]!.id).toBe("story_paid_60d");
    expect(store.stories[0]!.reminderSentAt).toBeNull();
    expect(storageMock.delete).not.toHaveBeenCalled();
    expect(sentEmails).toHaveLength(0);
    expect(store.accessTokens).toHaveLength(0);
  });

  it("paginates through multiple batches when more than one batch of expired drafts exists", async () => {
    const thirtyOneDaysAgo = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
    for (let i = 1; i <= 55; i++) {
      store.stories.push({
        id: `story_batch_${String(i).padStart(3, "0")}`,
        status: "DRAFT",
        creatorEmail: null,
        recipientNames: [],
        reminderSentAt: null,
        updatedAt: thirtyOneDaysAgo,
        media: [],
      });
    }

    const res = await POST(
      buildCronRequest("POST", `Bearer ${CRON_SECRET_VALUE}`)
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ reminded: 0, deleted: 55 });
    expect(store.stories).toHaveLength(0);
  });

  it("skips sending a reminder if a draft becomes PAID concurrently between findMany and updateMany", async () => {
    const sentEmails: Array<Record<string, unknown>> = [];
    mswServer.use(
      http.post("https://api.resend.com/emails", async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        sentEmails.push(body);
        return HttpResponse.json({ id: "unexpected" }, { status: 200 });
      })
    );

    const story: MockStoryRecord = {
      id: "story_concurrent_paid",
      status: "AWAITING_PAYMENT",
      creatorEmail: "concurrent@example.com",
      recipientNames: ["Ana", "Lucas"],
      reminderSentAt: null,
      updatedAt: new Date(Date.now() - 26 * 60 * 60 * 1000),
      media: [],
    };
    store.stories.push(story);

    // Simulate payment confirmation flipping status to PAID right after findMany returns
    const originalFindMany = prismaMock.story.findMany.getMockImplementation();
    prismaMock.story.findMany.mockImplementationOnce(async (args) => {
      const result = originalFindMany ? await originalFindMany(args) : [];
      story.status = "PAID";
      return result;
    });

    const res = await POST(
      buildCronRequest("POST", `Bearer ${CRON_SECRET_VALUE}`)
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ reminded: 0, deleted: 0 });
    expect(story.reminderSentAt).toBeNull();
    expect(sentEmails).toHaveLength(0);
    expect(store.accessTokens).toHaveLength(0);
  });
});
