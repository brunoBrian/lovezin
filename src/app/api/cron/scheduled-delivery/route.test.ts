import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mswServer } from "@/test/msw/server";

interface MockStoryRecord {
  id: string;
  shortCode: string;
  status: "DRAFT" | "AWAITING_PAYMENT" | "PAID";
  creatorEmail: string | null;
  recipientNames: string[];
  openAt: Date | null;
  openReminderSentAt: Date | null;
  updatedAt: Date;
}

const { store, prismaMock } = vi.hoisted(() => {
  const stories: MockStoryRecord[] = [];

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

    if (typeof where.status === "string" && story.status !== where.status) {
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

    if ("openReminderSentAt" in where && where.openReminderSentAt === null) {
      if (story.openReminderSentAt !== null) {
        return false;
      }
    }

    if (where.openAt && typeof where.openAt === "object") {
      const openAtFilter = where.openAt as { lte?: Date };
      if (openAtFilter.lte instanceof Date) {
        if (
          story.openAt === null ||
          !(story.openAt.getTime() <= openAtFilter.lte.getTime())
        ) {
          return false;
        }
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
          return sliced.map((s) => ({ ...s }));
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
              // Emulate Prisma @updatedAt auto-bumping unless explicitly preserved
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
          // Emulate Prisma @updatedAt auto-bumping unless explicitly preserved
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
    },
  };

  const store = {
    stories,
    reset() {
      stories.length = 0;
    },
  };

  return { store, prismaMock };
});

vi.mock("@/lib/db", () => ({
  prisma: prismaMock,
}));

import { GET, POST } from "./route";

const CRON_SECRET_VALUE = "cron_scheduled_delivery_secret_12345";

function buildCronRequest(
  method: "GET" | "POST",
  authorization?: string
): NextRequest {
  const headers = new Headers();
  if (authorization !== undefined) {
    headers.set("authorization", authorization);
  }
  return new NextRequest(
    "https://recordarme.com.br/api/cron/scheduled-delivery",
    {
      method,
      headers,
    }
  );
}

describe("/api/cron/scheduled-delivery", () => {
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

  it("sends 1 email with /q/<shortCode> link for PAID story with openAt <= now and openReminderSentAt null, preserving updatedAt; second run does not resend", async () => {
    const sentEmails: Array<Record<string, unknown>> = [];
    mswServer.use(
      http.post("https://api.resend.com/emails", async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        sentEmails.push(body);
        return HttpResponse.json({ id: "email_sched_1" }, { status: 200 });
      })
    );

    const originalUpdatedAt = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);

    store.stories.push({
      id: "story_due_1",
      shortCode: "abcd1234",
      status: "PAID",
      creatorEmail: "ana@example.com",
      recipientNames: ["Ana", "Lucas"],
      openAt: fiveMinAgo,
      openReminderSentAt: null,
      updatedAt: originalUpdatedAt,
    });

    const firstRes = await POST(
      buildCronRequest("POST", `Bearer ${CRON_SECRET_VALUE}`)
    );
    expect(firstRes.status).toBe(200);
    expect(await firstRes.json()).toEqual({ sent: 1 });

    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]!.to).toEqual(["ana@example.com"]);
    expect(String(sentEmails[0]!.html)).toContain(
      "https://recordarme.com.br/q/abcd1234"
    );

    const updatedStory = store.stories.find((s) => s.id === "story_due_1");
    expect(updatedStory?.openReminderSentAt).toBeInstanceOf(Date);
    expect(updatedStory?.updatedAt).toEqual(originalUpdatedAt);

    // Second run via GET must NOT resend
    const secondRes = await GET(
      buildCronRequest("GET", `Bearer ${CRON_SECRET_VALUE}`)
    );
    expect(secondRes.status).toBe(200);
    expect(await secondRes.json()).toEqual({ sent: 0 });
    expect(sentEmails).toHaveLength(1);
  });

  it("reverts openReminderSentAt to null (preserving updatedAt) when Resend returns 500 so next cycle can retry", async () => {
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
        return HttpResponse.json({ id: "email_sched_retry" }, { status: 200 });
      })
    );

    const originalUpdatedAt = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    store.stories.push({
      id: "story_retry_1",
      shortCode: "retry789",
      status: "PAID",
      creatorEmail: "retry@example.com",
      recipientNames: ["Carla"],
      openAt: new Date(Date.now() - 60_000),
      openReminderSentAt: null,
      updatedAt: originalUpdatedAt,
    });

    const firstRes = await POST(
      buildCronRequest("POST", `Bearer ${CRON_SECRET_VALUE}`)
    );
    expect(firstRes.status).toBe(200);
    expect(await firstRes.json()).toEqual({ sent: 0 });
    expect(store.stories[0]!.openReminderSentAt).toBeNull();
    expect(store.stories[0]!.updatedAt).toEqual(originalUpdatedAt);
    expect(sentEmails).toHaveLength(0);

    const secondRes = await POST(
      buildCronRequest("POST", `Bearer ${CRON_SECRET_VALUE}`)
    );
    expect(secondRes.status).toBe(200);
    expect(await secondRes.json()).toEqual({ sent: 1 });
    expect(store.stories[0]!.openReminderSentAt).toBeInstanceOf(Date);
    expect(store.stories[0]!.updatedAt).toEqual(originalUpdatedAt);
    expect(sentEmails).toHaveLength(1);

    errorSpy.mockRestore();
  });

  it("ignores PAID stories with openAt in the future, DRAFT/AWAITING_PAYMENT stories, or stories without openAt/creatorEmail", async () => {
    const sentEmails: Array<Record<string, unknown>> = [];
    mswServer.use(
      http.post("https://api.resend.com/emails", async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        sentEmails.push(body);
        return HttpResponse.json({ id: "unexpected" }, { status: 200 });
      })
    );

    const past = new Date(Date.now() - 10 * 60 * 1000);
    const future = new Date(Date.now() + 60 * 60 * 1000);
    const now = new Date();

    store.stories.push(
      {
        id: "story_future_paid",
        shortCode: "futr1111",
        status: "PAID",
        creatorEmail: "future@example.com",
        recipientNames: ["Ana"],
        openAt: future,
        openReminderSentAt: null,
        updatedAt: now,
      },
      {
        id: "story_draft_past",
        shortCode: "drft2222",
        status: "DRAFT",
        creatorEmail: "draft@example.com",
        recipientNames: ["João"],
        openAt: past,
        openReminderSentAt: null,
        updatedAt: now,
      },
      {
        id: "story_awaiting_past",
        shortCode: "awit3333",
        status: "AWAITING_PAYMENT",
        creatorEmail: "await@example.com",
        recipientNames: ["Maria"],
        openAt: past,
        openReminderSentAt: null,
        updatedAt: now,
      },
      {
        id: "story_no_openat",
        shortCode: "noop4444",
        status: "PAID",
        creatorEmail: "noopen@example.com",
        recipientNames: ["Pedro"],
        openAt: null,
        openReminderSentAt: null,
        updatedAt: now,
      },
      {
        id: "story_no_email",
        shortCode: "noem5555",
        status: "PAID",
        creatorEmail: null,
        recipientNames: ["Sofia"],
        openAt: past,
        openReminderSentAt: null,
        updatedAt: now,
      }
    );

    const res = await POST(
      buildCronRequest("POST", `Bearer ${CRON_SECRET_VALUE}`)
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ sent: 0 });
    expect(sentEmails).toHaveLength(0);
    for (const s of store.stories) {
      expect(s.openReminderSentAt).toBeNull();
    }
  });
});
