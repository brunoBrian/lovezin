import "server-only";
import { prisma } from "@/lib/db";
import { OpenedEmail } from "@/lib/email/opened-email";
import { sendEmail } from "@/lib/email/resend";
import { verifyDraftToken } from "@/lib/session";

export interface FirstOpenStoryInput {
  id: string;
  shortCode: string;
  recipientNames: string[];
  creatorEmail: string | null;
  firstOpenedAt: Date | string | null;
  updatedAt: Date | string;
}

export interface RecordFirstOpenOptions {
  creatorCookieValue?: string | null;
}

export interface RecordFirstOpenResult {
  notified: boolean;
}

function getAppUrl(): string {
  const raw = process.env.APP_URL?.trim() || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

/**
 * Atomically marks `firstOpenedAt` on the first non-creator visit to a PAID
 * story and notifies the creator via Resend (best-effort; never throws so the
 * recipient experience is never interrupted).
 */
export async function recordFirstOpenIfVisitor(
  story: FirstOpenStoryInput,
  options: RecordFirstOpenOptions = {}
): Promise<RecordFirstOpenResult> {
  if (story.firstOpenedAt !== null) {
    return { notified: false };
  }

  const creatorEmail = story.creatorEmail?.trim();
  if (!creatorEmail) {
    return { notified: false };
  }

  if (
    options.creatorCookieValue &&
    verifyDraftToken(options.creatorCookieValue) === story.id
  ) {
    return { notified: false };
  }

  const now = new Date();
  const preservedUpdatedAt =
    story.updatedAt instanceof Date
      ? story.updatedAt
      : new Date(story.updatedAt);

  const claim = await prisma.story.updateMany({
    where: {
      id: story.id,
      firstOpenedAt: null,
      status: "PAID",
    },
    data: {
      firstOpenedAt: now,
      updatedAt: preservedUpdatedAt,
    },
  });

  if (claim.count !== 1) {
    return { notified: false };
  }

  const names = story.recipientNames.map((n) => n.trim()).filter(Boolean);
  const storyLabel = names.length > 0 ? names.join(" & ") : undefined;
  const storyUrl = `${getAppUrl()}/h/${story.shortCode}`;
  const subject = storyLabel
    ? `❤️ ${storyLabel} — seu presente foi aberto agora!`
    : "❤️ Seu presente no Recordarme foi aberto agora!";

  try {
    await sendEmail({
      to: creatorEmail,
      subject,
      react: OpenedEmail({
        storyUrl,
        storyLabel,
      }),
    });
    return { notified: true };
  } catch (err) {
    console.error("Failed to send first-open notification email", err);
    return { notified: false };
  }
}
