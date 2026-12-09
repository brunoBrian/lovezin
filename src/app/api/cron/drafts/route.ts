import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { MagicLinkEmail } from "@/lib/email/magic-link-email";
import { sendEmail } from "@/lib/email/resend";
import { issueMagicToken } from "@/lib/magic-token";
import { getStorage } from "@/lib/storage";

export const dynamic = "force-dynamic";

const DEFAULT_APP_URL = "https://recordarme.com.br";
const REMINDER_AFTER_MS = 24 * 60 * 60 * 1000; // 24 hours
const CLEANUP_AFTER_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const BATCH_SIZE = 50;
const MAX_BATCHES_PER_RUN = 20;

const UNPAID_DRAFT_STATUSES: Array<"DRAFT" | "AWAITING_PAYMENT"> = [
  "DRAFT",
  "AWAITING_PAYMENT",
];

function resolveAppUrl(): string {
  const raw = process.env.APP_URL?.trim() || DEFAULT_APP_URL;
  return raw.replace(/\/+$/, "");
}

function isAuthorizedCronRequest(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return false;
  }

  const authHeader = request.headers.get("authorization");
  if (!authHeader) {
    return false;
  }

  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  const provided = match?.[1]?.trim();
  if (!provided) {
    return false;
  }

  const expectedBuf = Buffer.from(secret, "utf8");
  const receivedBuf = Buffer.from(provided, "utf8");

  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }

  return timingSafeEqual(expectedBuf, receivedBuf);
}

async function sendAbandonedDraftReminders(
  now: Date,
  reminderCutoff: Date,
  cleanupCutoff: Date
): Promise<number> {
  const appUrl = resolveAppUrl();
  let reminded = 0;
  let lastId: string | undefined;

  for (let batchIndex = 0; batchIndex < MAX_BATCHES_PER_RUN; batchIndex++) {
    const batch = await prisma.story.findMany({
      where: {
        status: { in: UNPAID_DRAFT_STATUSES },
        creatorEmail: { not: null },
        reminderSentAt: null,
        updatedAt: {
          lt: reminderCutoff,
          gte: cleanupCutoff,
        },
        ...(lastId ? { id: { gt: lastId } } : {}),
      },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
      select: {
        id: true,
        creatorEmail: true,
        recipientNames: true,
        updatedAt: true,
      },
    });

    if (batch.length === 0) {
      break;
    }

    lastId = batch[batch.length - 1]!.id;

    for (const story of batch) {
      const email = story.creatorEmail?.trim();
      if (!email) {
        continue;
      }

      const claimed = await prisma.story.updateMany({
        where: {
          id: story.id,
          status: { in: UNPAID_DRAFT_STATUSES },
          reminderSentAt: null,
        },
        data: {
          reminderSentAt: now,
          updatedAt: story.updatedAt,
        },
      });

      if (claimed.count === 0) {
        continue;
      }

      try {
        const { rawToken } = await issueMagicToken({
          storyId: story.id,
          email,
          purpose: "RESUME",
          expiresAt: null,
        });

        const url = `${appUrl}/editar?token=${rawToken}&purpose=RESUME`;
        const storyLabel =
          story.recipientNames.length > 0
            ? story.recipientNames.join(" & ")
            : undefined;

        await sendEmail({
          to: email,
          subject: "Continue sua história no Recordarme",
          react: MagicLinkEmail({
            purpose: "RESUME",
            url,
            storyLabel,
          }),
        });

        reminded += 1;
      } catch (error) {
        console.error(
          `[cron/drafts] failed to send reminder for story ${story.id}:`,
          error
        );
        await prisma.story
          .update({
            where: { id: story.id },
            data: {
              reminderSentAt: null,
              updatedAt: story.updatedAt,
            },
          })
          .catch((releaseError) => {
            console.error(
              `[cron/drafts] failed to release reminderSentAt for story ${story.id}:`,
              releaseError
            );
          });
      }
    }

    if (batch.length < BATCH_SIZE) {
      break;
    }
  }

  return reminded;
}

async function cleanupExpiredDrafts(cleanupCutoff: Date): Promise<number> {
  let deleted = 0;
  let lastId: string | undefined;

  for (let batchIndex = 0; batchIndex < MAX_BATCHES_PER_RUN; batchIndex++) {
    const batch = await prisma.story.findMany({
      where: {
        status: { in: UNPAID_DRAFT_STATUSES },
        updatedAt: {
          lt: cleanupCutoff,
        },
        ...(lastId ? { id: { gt: lastId } } : {}),
      },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
      select: {
        id: true,
        media: {
          select: {
            storageKey: true,
          },
        },
      },
    });

    if (batch.length === 0) {
      break;
    }

    lastId = batch[batch.length - 1]!.id;

    for (const story of batch) {
      const deletedResult = await prisma.story.deleteMany({
        where: {
          id: story.id,
          status: { in: UNPAID_DRAFT_STATUSES },
        },
      });

      if (deletedResult.count === 0) {
        continue;
      }

      deleted += 1;

      if (story.media.length > 0) {
        const storage = getStorage();
        for (const media of story.media) {
          try {
            await storage.delete(media.storageKey);
          } catch (error) {
            console.error(
              `[cron/drafts] failed to delete storage object ${media.storageKey} for story ${story.id}:`,
              error
            );
          }
        }
      }
    }

    if (batch.length < BATCH_SIZE) {
      break;
    }
  }

  return deleted;
}

async function handleCronDrafts(request: NextRequest): Promise<NextResponse> {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();
    const reminderCutoff = new Date(now.getTime() - REMINDER_AFTER_MS);
    const cleanupCutoff = new Date(now.getTime() - CLEANUP_AFTER_MS);

    const reminded = await sendAbandonedDraftReminders(
      now,
      reminderCutoff,
      cleanupCutoff
    );
    const deleted = await cleanupExpiredDrafts(cleanupCutoff);

    return NextResponse.json({ reminded, deleted }, { status: 200 });
  } catch (error) {
    console.error("[cron/drafts] unexpected error:", error);
    return NextResponse.json(
      { error: "Failed to process draft cron" },
      { status: 500 }
    );
  }
}

/**
 * Portable draft maintenance cron endpoint (EventBridge Scheduler via POST).
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  return handleCronDrafts(request);
}

/**
 * Portable draft maintenance cron endpoint (Vercel Cron via GET).
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  return handleCronDrafts(request);
}
