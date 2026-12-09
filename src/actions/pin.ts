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

/**
 * Validates a visitor's PIN for a protected PAID story on the server and sets
 * an httpOnly 24h unlock cookie scoped to that story.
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
    },
  });

  if (!story || story.status !== "PAID" || !story.surprisePinHash) {
    return {
      status: "error",
      message: INVALID_PIN_MESSAGE,
    };
  }

  if (!verifyStoryPin(pin, story.surprisePinHash)) {
    return {
      status: "error",
      message: INVALID_PIN_MESSAGE,
    };
  }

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
