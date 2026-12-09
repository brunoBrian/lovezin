"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import {
  getPinCookieName,
  getPinCookieOptions,
  PIN_REGEX,
  signPinUnlockToken,
  verifyStoryPin,
} from "@/lib/pin";

export interface PinGateState {
  status: "idle" | "error" | "unlocked";
  message: string;
}

const INVALID_PIN_MESSAGE = "PIN incorreto. Tente novamente.";
const MAX_ATTEMPTS_BEFORE_LOCK = 5;

/** Returns lockout duration in ms based on how many failed attempts. */
function getLockoutDurationMs(failedAttempts: number): number {
  if (failedAttempts >= 15) return 2 * 60 * 60 * 1000; // 2 hours
  if (failedAttempts >= 10) return 30 * 60 * 1000; // 30 min
  return 5 * 60 * 1000; // 5 min
}

/**
 * Validates a visitor's PIN for a protected PAID story on the server and sets
 * an httpOnly 24h unlock cookie scoped to that story.
 * Implements progressive lockout after 5 failed attempts.
 * Compatible with React 19 `useActionState`.
 */
export async function verifyStoryPinAction(
  _prevState: PinGateState,
  formData: FormData
): Promise<PinGateState> {
  const rawShortCode = formData.get("shortCode");
  const rawPin = formData.get("pin");

  const shortCode = typeof rawShortCode === "string" ? rawShortCode.trim() : "";
  const pin = typeof rawPin === "string" ? rawPin.trim() : "";

  if (!shortCode || !PIN_REGEX.test(pin)) {
    return {
      status: "error",
      message: INVALID_PIN_MESSAGE,
    };
  }

  const story = await prisma.story.findUnique({
    where: { shortCode },
    select: {
      id: true,
      shortCode: true,
      status: true,
      surprisePinHash: true,
      pinFailedAttempts: true,
      pinLockedUntil: true,
    },
  });

  if (!story || story.status !== "PAID" || !story.surprisePinHash) {
    return {
      status: "error",
      message: INVALID_PIN_MESSAGE,
    };
  }

  // Check lockout
  if (story.pinLockedUntil && story.pinLockedUntil.getTime() > Date.now()) {
    const remainingMin = Math.ceil(
      (story.pinLockedUntil.getTime() - Date.now()) / 60_000
    );
    return {
      status: "error",
      message: `Muitas tentativas. Tente novamente em ${remainingMin} minuto${remainingMin === 1 ? "" : "s"}.`,
    };
  }

  if (!verifyStoryPin(pin, story.surprisePinHash)) {
    const newAttempts = story.pinFailedAttempts + 1;
    const shouldLock = newAttempts >= MAX_ATTEMPTS_BEFORE_LOCK;

    await prisma.story.update({
      where: { id: story.id },
      data: {
        pinFailedAttempts: newAttempts,
        ...(shouldLock
          ? {
              pinLockedUntil: new Date(
                Date.now() + getLockoutDurationMs(newAttempts)
              ),
            }
          : {}),
      },
    });

    if (shouldLock) {
      const lockMin = Math.round(getLockoutDurationMs(newAttempts) / 60_000);
      return {
        status: "error",
        message: `Muitas tentativas. Tente novamente em ${lockMin} minutos.`,
      };
    }

    return {
      status: "error",
      message: INVALID_PIN_MESSAGE,
    };
  }

  // Success — reset attempts and set unlock cookie
  await prisma.story.update({
    where: { id: story.id },
    data: {
      pinFailedAttempts: 0,
      pinLockedUntil: null,
    },
  });

  const token = signPinUnlockToken(story.id);
  const cookieStore = await cookies();
  cookieStore.set(
    getPinCookieName(story.shortCode),
    token,
    getPinCookieOptions()
  );

  revalidatePath(`/h/${story.shortCode}`);

  return {
    status: "unlocked",
    message: "",
  };
}
