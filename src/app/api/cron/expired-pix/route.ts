import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ExpiredPixEmail } from "@/lib/email/expired-pix-email";
import { sendEmail } from "@/lib/email/resend";
import { issueMagicToken } from "@/lib/magic-token";

export const dynamic = "force-dynamic";

const DEFAULT_APP_URL = "https://recordarme.com.br";
const BATCH_SIZE = 50;
const MAX_BATCHES_PER_RUN = 10;

function resolveAppUrl(): string {
  const raw = process.env.APP_URL?.trim() || DEFAULT_APP_URL;
  return raw.replace(/\/+$/, "");
}

function isAuthorizedCronRequest(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;

  const authHeader = request.headers.get("authorization");
  if (!authHeader) return false;

  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  const provided = match?.[1]?.trim();
  if (!provided) return false;

  const expectedBuf = Buffer.from(secret, "utf8");
  const receivedBuf = Buffer.from(provided, "utf8");

  if (expectedBuf.length !== receivedBuf.length) return false;
  return timingSafeEqual(expectedBuf, receivedBuf);
}

async function handleExpiredPix(_request: NextRequest): Promise<NextResponse> {
  const appUrl = resolveAppUrl();
  const now = new Date();
  let reminded = 0;
  let expired = 0;
  let lastId: string | undefined;

  for (let batch = 0; batch < MAX_BATCHES_PER_RUN; batch++) {
    const payments = await prisma.payment.findMany({
      where: {
        status: "PENDING",
        expiresAt: { lt: now },
        ...(lastId ? { id: { gt: lastId } } : {}),
      },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
      select: {
        id: true,
        storyId: true,
        story: {
          select: {
            creatorEmail: true,
            recipientNames: true,
            status: true,
          },
        },
      },
    });

    if (payments.length === 0) break;
    lastId = payments[payments.length - 1]!.id;

    for (const payment of payments) {
      // Mark as expired
      const updated = await prisma.payment.updateMany({
        where: { id: payment.id, status: "PENDING" },
        data: { status: "EXPIRED" },
      });

      if (updated.count === 0) continue;
      expired += 1;

      // Check if story already has an approved payment (don't send reminder)
      const hasApproved = await prisma.payment.findFirst({
        where: { storyId: payment.storyId, status: "APPROVED" },
        select: { id: true },
      });
      if (hasApproved) continue;

      const email = payment.story.creatorEmail?.trim();
      if (!email) continue;

      try {
        const { rawToken } = await issueMagicToken({
          storyId: payment.storyId,
          email,
          purpose: "RESUME",
          expiresAt: null,
        });

        const resumeUrl = `${appUrl}/editar?token=${rawToken}&purpose=RESUME`;
        const storyLabel =
          payment.story.recipientNames.length > 0
            ? payment.story.recipientNames.join(" & ")
            : undefined;

        await sendEmail({
          to: email,
          subject: "Seu Pix expirou — retome sua história",
          react: ExpiredPixEmail({ resumeUrl, storyLabel }),
        });

        reminded += 1;
      } catch (error) {
        console.error(
          `[cron/expired-pix] failed to send reminder for payment ${payment.id}:`,
          error
        );
      }
    }

    if (payments.length < BATCH_SIZE) break;
  }

  return NextResponse.json({ expired, reminded }, { status: 200 });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return handleExpiredPix(request);
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return handleExpiredPix(request);
}
