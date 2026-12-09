"use server";

import { cookies } from "next/headers";
import {
  CONSENT_COOKIE_NAME,
  getConsentCookieOptions,
  parseConsentValue,
  type ConsentStatus,
} from "@/lib/analytics/consent";
import { prisma } from "@/lib/db";
import { DRAFT_SESSION_COOKIE, verifyDraftToken } from "@/lib/session";

export interface ConsentActionState {
  status: "idle" | "saved" | "error";
  consent: ConsentStatus | null;
}

/**
 * Persists the user's LGPD cookie/marketing consent preference in a cookie and,
 * if a draft story session exists, updates `Story.marketingConsent` in PostgreSQL.
 */
export async function saveConsentAction(
  _prevState: ConsentActionState,
  formData: FormData
): Promise<ConsentActionState> {
  const rawChoice = formData.get("choice");
  const parsed =
    typeof rawChoice === "string" ? parseConsentValue(rawChoice) : null;

  if (!parsed) {
    return { status: "error", consent: null };
  }

  const store = await cookies();
  store.set(CONSENT_COOKIE_NAME, parsed, getConsentCookieOptions());

  const draftToken = store.get(DRAFT_SESSION_COOKIE)?.value;
  const storyId = draftToken ? verifyDraftToken(draftToken) : null;

  if (storyId) {
    try {
      const existing = await prisma.story.findUnique({
        where: { id: storyId },
        select: { id: true, updatedAt: true },
      });

      if (existing) {
        await prisma.story.update({
          where: { id: storyId },
          data: {
            marketingConsent: parsed === "accepted",
            updatedAt: existing.updatedAt,
          },
        });
      }
    } catch {
      // Best-effort DB sync; cookie remains authoritative for client tracking
    }
  }

  return { status: "saved", consent: parsed };
}
