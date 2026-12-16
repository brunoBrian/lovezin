"use server";

import { randomUUID } from "node:crypto";
import type { PaymentStatus, Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { applyDiscountCents, getActiveDiscount } from "@/lib/discount";
import {
  confirmApprovedPayment,
  createPixPayment,
} from "@/lib/payments/mercadopago";
import {
  getEffectivePlan,
  getPlan,
  getUpgradePriceCents,
  PLAN_ORDER,
  PLAN_RANK,
  PLANS,
  validateStoryAgainstPlan,
  type PlanExcess,
  type PlanId,
} from "@/lib/plans";
import { DRAFT_SESSION_COOKIE, verifyDraftToken } from "@/lib/session";
import { getOccasion } from "@/occasions";
import { isPlanCountedPhoto } from "@/lib/story-photos";

const DEFAULT_APP_URL = "https://recordarme.com.br";

const CheckoutFormSchema = z.object({
  storyId: z.string().trim().min(1, "História inválida."),
  planId: z.enum(["essencial", "completo", "inesquecivel"]),
  email: z.string().trim().optional(),
  promoCode: z.string().trim().optional(),
});

/** Active promo codes — maps code (uppercase) to override price in cents. */
const ACTIVE_PROMOS: Record<string, number> = {
  // TESTE: 1, // Desabilitado temporariamente
};

const EmailSchema = z.string().trim().email("Informe um e-mail válido.");

export type CheckoutState =
  | { status: "idle" }
  | {
      status: "excess";
      planId: PlanId;
      excess: PlanExcess[];
      message: string;
    }
  | {
      status: "created";
      paymentId: string;
      mpPaymentId: string;
      kind: "PURCHASE" | "UPGRADE";
      planId: PlanId;
      fromPlanId: PlanId | null;
      amountCents: number;
      pixQrCode: string;
      pixCopyPaste: string;
      expiresAt: string;
    }
  | { status: "error"; message: string };

function isPlanId(value: string | null | undefined): value is PlanId {
  return typeof value === "string" && (PLAN_ORDER as readonly string[]).includes(value);
}

function resolveNotificationUrl(): string {
  const base = (process.env.APP_URL?.trim() || DEFAULT_APP_URL).replace(
    /\/+$/,
    ""
  );
  return `${base}/api/webhooks/mercadopago`;
}

/**
 * React 19 `useActionState`-compatible Server Action that validates story content
 * against the selected plan, computes exact purchase or upgrade pricing, creates
 * a Mercado Pago Pix payment, and persists the `Payment` record.
 */
export async function createCheckoutPixAction(
  _prevState: CheckoutState,
  formData: FormData
): Promise<CheckoutState> {
  const parsed = CheckoutFormSchema.safeParse({
    storyId: formData.get("storyId"),
    planId: formData.get("planId"),
    email: formData.get("email") ?? undefined,
    promoCode: formData.get("promoCode") ?? undefined,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        parsed.error.issues[0]?.message ??
        "Dados de checkout inválidos. Tente novamente.",
    };
  }

  const { storyId, planId, email: rawEmail, promoCode } = parsed.data;
  const promoOverrideCents = promoCode
    ? ACTIVE_PROMOS[promoCode.toUpperCase()]
    : undefined;

  // Authorize session cookie matches storyId (intentionally allows PAID stories
  // even after editUntil expires so Essencial users can still upgrade to unlock editing)
  const store = await cookies();
  const token = store.get(DRAFT_SESSION_COOKIE)?.value;
  const sessionStoryId = token ? verifyDraftToken(token) : null;

  if (!sessionStoryId || sessionStoryId !== storyId) {
    return {
      status: "error",
      message: "Sessão inválida ou sem permissão para esta história.",
    };
  }

  const story = await prisma.story.findUnique({
    where: { id: storyId },
    select: {
      id: true,
      shortCode: true,
      occasionId: true,
      themeId: true,
      status: true,
      planId: true,
      editUntil: true,
      paidAt: true,
      discountPercent: true,
      discountExpiresAt: true,
      musicUrl: true,
      creatorEmail: true,
      recipientNames: true,
      moments: {
        select: { kind: true },
      },
      media: {
        select: { kind: true, role: true, momentId: true },
      },
      payments: {
        where: { status: "APPROVED" },
        select: { planId: true },
      },
    },
  });

  if (!story) {
    return { status: "error", message: "História não encontrada." };
  }

  // Resolve and validate payer email
  const candidateEmail =
    rawEmail && rawEmail.trim().length > 0
      ? rawEmail.trim().toLowerCase()
      : story.creatorEmail?.trim().toLowerCase() ?? "";

  const emailCheck = EmailSchema.safeParse(candidateEmail);
  if (!emailCheck.success) {
    return {
      status: "error",
      message: "Informe um e-mail válido para receber sua história e o QR Code.",
    };
  }
  const payerEmail = emailCheck.data;

  // Determine PURCHASE vs UPGRADE and exact price in cents
  const approvedPlanIds: PlanId[] = story.payments
    .map((p) => p.planId)
    .filter(isPlanId);
  if (story.status === "PAID" && isPlanId(story.planId)) {
    approvedPlanIds.push(story.planId);
  }
  const effectivePlan = getEffectivePlan(approvedPlanIds);

  let kind: "PURCHASE" | "UPGRADE" = "PURCHASE";
  let fromPlanId: PlanId | null = null;
  let amountCents: number;

  if (story.status === "PAID" && effectivePlan !== null) {
    if (PLAN_RANK[planId] <= PLAN_RANK[effectivePlan]) {
      return {
        status: "error",
        message: "Escolha um plano superior ao seu plano atual para fazer upgrade.",
      };
    }
    kind = "UPGRADE";
    fromPlanId = effectivePlan;
    amountCents = getUpgradePriceCents(effectivePlan, planId);
  } else {
    amountCents = PLANS[planId].priceCents;
  }

  // Validate story content against the target plan without truncating (Review Focus #2)
  const occasion = getOccasion(story.occasionId);
  const rawThemeIdx = occasion
    ? (occasion.themes as readonly string[]).indexOf(story.themeId)
    : 0;
  const themeIndexInOccasion = rawThemeIdx >= 0 ? rawThemeIdx : 0;

  const excess = validateStoryAgainstPlan(
    {
      momentCount: story.moments.length,
      photoCount: story.media.filter(isPlanCountedPhoto).length,
      themeIndexInOccasion,
      hasMusic: Boolean(story.musicUrl && story.musicUrl.trim().length > 0),
      hasAudioOrVideoMoment: story.moments.some(
        (m) => m.kind === "AUDIO" || m.kind === "VIDEO"
      ),
      hasSealedMoment: story.moments.some((m) => m.kind === "SEALED"),
    },
    planId
  );

  if (excess.length > 0) {
    return {
      status: "excess",
      planId,
      excess,
      message:
        "Sua história ultrapassa alguns limites do plano escolhido. Escolha um plano superior ou ajuste o conteúdo.",
    };
  }

  const activeDiscount =
    kind === "PURCHASE"
      ? getActiveDiscount(story.discountPercent, story.discountExpiresAt)
      : null;
  const effectiveAmountCents =
    promoOverrideCents != null
      ? amountCents
      : activeDiscount
        ? applyDiscountCents(amountCents, activeDiscount.percent)
        : amountCents;

  const targetPlan = getPlan(planId);
  const description =
    kind === "UPGRADE"
      ? `Recordarme — Upgrade para ${targetPlan.name}`
      : activeDiscount
        ? `Recordarme — Plano ${targetPlan.name} (${activeDiscount.percent}% OFF)`
        : `Recordarme — Plano ${targetPlan.name}`;

  try {
    const pix = await createPixPayment({
      amountCents: effectiveAmountCents,
      description,
      payerEmail,
      externalReference: story.id,
      idempotencyKey: `${story.id}-${kind}-${planId}-${randomUUID()}`,
      notificationUrl: resolveNotificationUrl(),
      ...(promoOverrideCents != null ? { overrideAmountCents: promoOverrideCents } : {}),
    });

    const createdPayment = await prisma.payment.create({
      data: {
        storyId: story.id,
        kind,
        fromPlanId,
        planId,
        amountCents: effectiveAmountCents,
        mpPaymentId: pix.mpPaymentId,
        status: pix.status,
        pixQrCode: pix.pixQrCode,
        pixCopyPaste: pix.pixCopyPaste,
        expiresAt: pix.expiresAt,
        raw: pix.raw as Prisma.InputJsonValue,
      },
      select: { id: true, mpPaymentId: true },
    });

    const storyUpdates: Prisma.StoryUpdateInput = {};
    if (story.creatorEmail !== payerEmail) {
      storyUpdates.creatorEmail = payerEmail;
    }
    if (story.status === "DRAFT") {
      storyUpdates.status = "AWAITING_PAYMENT";
    }
    if (Object.keys(storyUpdates).length > 0) {
      await prisma.story.update({
        where: { id: story.id },
        data: storyUpdates,
      });
    }

    return {
      status: "created",
      paymentId: createdPayment.id,
      mpPaymentId: createdPayment.mpPaymentId,
      kind,
      planId,
      fromPlanId,
      amountCents,
      pixQrCode: pix.pixQrCode,
      pixCopyPaste: pix.pixCopyPaste,
      expiresAt: pix.expiresAt.toISOString(),
    };
  } catch (error) {
    console.error("[createCheckoutPixAction] failed:", error);
    return {
      status: "error",
      message:
        "Não foi possível gerar o Pix agora. Tente novamente em instantes.",
    };
  }
}

/**
 * Checks the current status of a Payment for the authenticated draft/edit session,
 * querying Mercado Pago as a fallback when still PENDING and confirming approval
 * via the same idempotent helper used by the webhook route.
 */
export async function checkPaymentStatusAction(
  paymentId: string
): Promise<{ status: PaymentStatus }> {
  if (!paymentId || paymentId.trim().length === 0) {
    throw new Error("UNAUTHORIZED");
  }

  const store = await cookies();
  const token = store.get(DRAFT_SESSION_COOKIE)?.value;
  const sessionStoryId = token ? verifyDraftToken(token) : null;

  if (!sessionStoryId) {
    throw new Error("UNAUTHORIZED");
  }

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: {
      id: true,
      storyId: true,
      mpPaymentId: true,
      status: true,
      deliveryEmailSentAt: true,
    },
  });

  if (!payment || payment.storyId !== sessionStoryId) {
    throw new Error("UNAUTHORIZED");
  }

  if (payment.status === "APPROVED" && payment.deliveryEmailSentAt !== null) {
    return { status: "APPROVED" };
  }

  const result = await confirmApprovedPayment(payment.mpPaymentId);
  return { status: result.status };
}

/**
 * Dev-only helper to simulate a Mercado Pago Pix approval locally without
 * calling the real bank/Mercado Pago confirmation endpoint.
 */
export async function simulateDevPixApprovalAction(
  paymentId: string
): Promise<{ status: PaymentStatus }> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("FORBIDDEN");
  }

  if (!paymentId || paymentId.trim().length === 0) {
    throw new Error("UNAUTHORIZED");
  }

  const store = await cookies();
  const token = store.get(DRAFT_SESSION_COOKIE)?.value;
  const sessionStoryId = token ? verifyDraftToken(token) : null;

  if (!sessionStoryId) {
    throw new Error("UNAUTHORIZED");
  }

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: { id: true, storyId: true, mpPaymentId: true },
  });

  if (!payment || payment.storyId !== sessionStoryId) {
    throw new Error("UNAUTHORIZED");
  }

  const result = await confirmApprovedPayment(payment.mpPaymentId, {
    bypassMpStatusCheck: true,
  });
  return { status: result.status };
}
