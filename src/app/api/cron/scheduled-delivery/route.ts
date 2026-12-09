import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email/resend";
import { ScheduledOpenEmail } from "@/lib/email/scheduled-open-email";

export const dynamic = "force-dynamic";

const DEFAULT_APP_URL = "https://recordarme.com.br";
const BATCH_SIZE = 50;
const MAX_BATCHES_PER_RUN = 20;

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

async function sendScheduledOpenReminders(now: Date): Promise<number> {
  const appUrl = resolveAppUrl();
  let sent = 0;
  let lastId: string | undefined;

  for (let batchIndex = 0; batchIndex < MAX_BATCHES_PER_RUN; batchIndex++) {
    const batch = await prisma.story.findMany({
      where: {
        status: "PAID",
        creatorEmail: { not: null },
        openAt: { lte: now },
        openReminderSentAt: null,
        ...(lastId ? { id: { gt: lastId } } : {}),
      },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
      select: {
        id: true,
        shortCode: true,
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
          status: "PAID",
          openReminderSentAt: null,
          openAt: { lte: now },
        },
        data: {
          openReminderSentAt: now,
          updatedAt: story.updatedAt,
        },
      });

      if (claimed.count === 0) {
        continue;
      }

      try {
        const url = `${appUrl}/q/${story.shortCode}`;
        const storyLabel =
          story.recipientNames.length > 0
            ? story.recipientNames.join(" & ")
            : undefined;

        await sendEmail({
          to: email,
          subject: "Sua história agendada já está aberta no Recordarme!",
          react: ScheduledOpenEmail({
            url,
            storyLabel,
          }),
        });

        sent += 1;
      } catch (error) {
        console.error(
          `[cron/scheduled-delivery] failed to send reminder for story ${story.id}:`,
          error
        );
        await prisma.story
          .update({
            where: { id: story.id },
            data: {
              openReminderSentAt: null,
              updatedAt: story.updatedAt,
            },
          })
          .catch((releaseError) => {
            console.error(
              `[cron/scheduled-delivery] failed to release openReminderSentAt for story ${story.id}:`,
              releaseError
            );
          });
      }
    }

    if (batch.length < BATCH_SIZE) {
      break;
    }
  }

  return sent;
}

async function handleScheduledDeliveryCron(
  request: NextRequest
): Promise<NextResponse> {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();
    const sent = await sendScheduledOpenReminders(now);
    return NextResponse.json({ sent }, { status: 200 });
  } catch (error) {
    console.error("[cron/scheduled-delivery] unexpected error:", error);
    return NextResponse.json(
      { error: "Failed to process scheduled delivery cron" },
      { status: 500 }
    );
  }
}

/**
 * Portable scheduled delivery reminder cron endpoint (EventBridge Scheduler via POST).
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  return handleScheduledDeliveryCron(request);
}

/**
 * Portable scheduled delivery reminder cron endpoint (Vercel Cron via GET).
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  return handleScheduledDeliveryCron(request);
}
