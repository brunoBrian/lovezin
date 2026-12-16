import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { PaymentStatus, Prisma } from "@prisma/client";
import { revalidateTag } from "next/cache";
import { trackServerFunnelEvent } from "@/lib/analytics/events";
import { sendMetaConversionPurchase } from "@/lib/analytics/meta-capi";
import { prisma } from "@/lib/db";
import { AdminPaymentEmail } from "@/lib/email/admin-payment-email";
import { DeliveryEmail } from "@/lib/email/delivery-email";
import { sendEmail } from "@/lib/email/resend";
import { issueMagicToken } from "@/lib/magic-token";
import {
  computeEditUntil,
  getEffectivePlan,
  getPlan,
  PLAN_ORDER,
  type PlanId,
} from "@/lib/plans";
import { generateQrAssets } from "@/lib/qr/generate-a6";

const MERCADO_PAGO_API_BASE = "https://api.mercadopago.com";
const DEFAULT_PIX_EXPIRY_MINUTES = 30;
const DEFAULT_APP_URL = "https://recordarme.com.br";

export interface CreatePixPaymentParams {
  amountCents: number;
  description: string;
  payerEmail: string;
  externalReference: string;
  idempotencyKey: string;
  notificationUrl?: string;
  expiresInMinutes?: number;
  /** When set, overrides amountCents for the actual MP charge (promo pricing). */
  overrideAmountCents?: number;
}

export interface CreatePixPaymentResult {
  mpPaymentId: string;
  status: PaymentStatus;
  pixQrCode: string;
  pixCopyPaste: string;
  expiresAt: Date;
  raw: Record<string, unknown>;
}

export interface MercadoPagoPaymentDetails {
  mpPaymentId: string;
  status: string;
  externalReference: string | null;
  raw: Record<string, unknown>;
}

export interface VerifyWebhookSignatureParams {
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string | null;
  secret?: string;
}

export interface ConfirmPaymentResult {
  found: boolean;
  status: PaymentStatus;
  emailSent: boolean;
}

function getAccessToken(): string {
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim();
  if (!token) {
    throw new Error(
      "MERCADO_PAGO_ACCESS_TOKEN environment variable is required"
    );
  }
  return token;
}

function resolveAppUrl(): string {
  const raw = process.env.APP_URL?.trim() || DEFAULT_APP_URL;
  return raw.replace(/\/+$/, "");
}

function resolveDomain(appUrl: string): string {
  try {
    return new URL(appUrl).host;
  } catch {
    return appUrl.replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
  }
}

/**
 * Maps Mercado Pago payment status strings to Prisma `PaymentStatus`.
 */
export function mapMpStatusToPaymentStatus(mpStatus: string): PaymentStatus {
  switch (mpStatus.toLowerCase()) {
    case "approved":
      return "APPROVED";
    case "rejected":
    case "cancelled":
    case "refunded":
    case "charged_back":
      return "REJECTED";
    case "expired":
      return "EXPIRED";
    default:
      return "PENDING";
  }
}

function isPublicWebhookUrl(rawUrl: string | undefined): rawUrl is string {
  if (!rawUrl) return false;
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    return host !== "localhost" && host !== "127.0.0.1" && host !== "0.0.0.0";
  } catch {
    return false;
  }
}

/**
 * Creates a Pix payment directly via Mercado Pago's REST API (`POST /v1/payments`).
 */
export async function createPixPayment(
  params: CreatePixPaymentParams
): Promise<CreatePixPaymentResult> {
  const effectiveCents = params.overrideAmountCents ?? params.amountCents;
  if (!Number.isInteger(effectiveCents) || effectiveCents < 1) {
    throw new Error(
      `Invalid Pix payment amountCents: ${String(effectiveCents)}`
    );
  }

  const accessToken = getAccessToken();
  const transactionAmount = params.overrideAmountCents != null
    ? Number((params.overrideAmountCents / 100).toFixed(2))
    : Number((params.amountCents / 100).toFixed(2));
  const expiresMinutes = params.expiresInMinutes ?? DEFAULT_PIX_EXPIRY_MINUTES;
  const defaultExpiresAt = new Date(Date.now() + expiresMinutes * 60 * 1000);

  const body: Record<string, unknown> = {
    transaction_amount: transactionAmount,
    description: params.description,
    payment_method_id: "pix",
    external_reference: params.externalReference,
    date_of_expiration: defaultExpiresAt.toISOString(),
    payer: {
      email: params.payerEmail,
    },
  };

  if (isPublicWebhookUrl(params.notificationUrl)) {
    body.notification_url = params.notificationUrl;
  }

  const response = await fetch(`${MERCADO_PAGO_API_BASE}/v1/payments`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": params.idempotencyKey,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new Error(
      `Mercado Pago createPixPayment failed (${response.status}): ${errorText}`
    );
  }

  const data = (await response.json()) as Record<string, unknown>;
  const poi = data.point_of_interaction as
    | {
        transaction_data?: {
          qr_code?: string;
          qr_code_base64?: string;
        };
      }
    | undefined;

  const qrCodeCopyPaste = poi?.transaction_data?.qr_code ?? "";
  const qrCodeBase64 = poi?.transaction_data?.qr_code_base64 ?? "";

  if (!data.id || !qrCodeCopyPaste) {
    throw new Error(
      "Mercado Pago response missing payment id or Pix QR code data"
    );
  }

  const expiresAt =
    typeof data.date_of_expiration === "string"
      ? new Date(data.date_of_expiration)
      : defaultExpiresAt;

  return {
    mpPaymentId: String(data.id),
    status: mapMpStatusToPaymentStatus(String(data.status ?? "pending")),
    pixQrCode: qrCodeBase64 || qrCodeCopyPaste,
    pixCopyPaste: qrCodeCopyPaste,
    expiresAt: Number.isNaN(expiresAt.getTime()) ? defaultExpiresAt : expiresAt,
    raw: data,
  };
}

/**
 * Fetches authoritative payment status from Mercado Pago (`GET /v1/payments/:id`).
 */
export async function getMercadoPagoPayment(
  mpPaymentId: string
): Promise<MercadoPagoPaymentDetails> {
  const accessToken = getAccessToken();
  const response = await fetch(
    `${MERCADO_PAGO_API_BASE}/v1/payments/${encodeURIComponent(mpPaymentId)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    }
  );

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new Error(
      `Mercado Pago getMercadoPagoPayment failed (${response.status}): ${errorText}`
    );
  }

  const data = (await response.json()) as Record<string, unknown>;

  return {
    mpPaymentId: String(data.id ?? mpPaymentId),
    status: String(data.status ?? "pending"),
    externalReference:
      typeof data.external_reference === "string"
        ? data.external_reference
        : null,
    raw: data,
  };
}

/**
 * Verifies Mercado Pago webhook `x-signature` HMAC-SHA256 using timing-safe comparison.
 * Manifest format: `id:<data.id>;request-id:<x-request-id>;ts:<ts>;`
 */
export function verifyWebhookSignature(
  params: VerifyWebhookSignatureParams
): boolean {
  const secret = (params.secret ?? process.env.MERCADO_PAGO_WEBHOOK_SECRET)?.trim();
  if (!secret || !params.xSignature || !params.xRequestId || !params.dataId) {
    return false;
  }

  let ts: string | null = null;
  let v1: string | null = null;

  for (const part of params.xSignature.split(",")) {
    const [rawKey, ...rest] = part.split("=");
    if (!rawKey || rest.length === 0) continue;
    const key = rawKey.trim();
    const value = rest.join("=").trim();
    if (key === "ts") ts = value;
    if (key === "v1") v1 = value;
  }

  if (!ts || !v1 || !/^[a-f0-9]+$/i.test(v1)) {
    return false;
  }

  const manifest = `id:${params.dataId.toLowerCase()};request-id:${params.xRequestId};ts:${ts};`;
  const computedHex = createHmac("sha256", secret).update(manifest).digest("hex");

  const expectedBuf = Buffer.from(computedHex, "hex");
  const receivedBuf = Buffer.from(v1, "hex");

  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }

  return timingSafeEqual(expectedBuf, receivedBuf);
}

function isPlanId(value: string | null | undefined): value is PlanId {
  return (
    typeof value === "string" && (PLAN_ORDER as readonly string[]).includes(value)
  );
}

/**
 * Idempotently confirms a Mercado Pago payment, updates `Story`, revalidates cache,
 * and sends the delivery email (with PNG + A6 PDF QR code and EDIT magic link)
 * **exactly once**, even under concurrent webhook + polling calls.
 */
export async function confirmApprovedPayment(
  mpPaymentId: string,
  options?: { bypassMpStatusCheck?: boolean }
): Promise<ConfirmPaymentResult> {
  const payment = await prisma.payment.findUnique({
    where: { mpPaymentId },
    include: {
      story: {
        select: {
          id: true,
          shortCode: true,
          occasionId: true,
          status: true,
          planId: true,
          paidAt: true,
          editUntil: true,
          creatorEmail: true,
          recipientNames: true,
          marketingConsent: true,
        },
      },
    },
  });

  if (!payment || !payment.story) {
    return { found: false, status: "PENDING", emailSent: false };
  }

  // Already confirmed and delivered — fast-path idempotent exit
  if (payment.status === "APPROVED" && payment.deliveryEmailSentAt !== null) {
    return { found: true, status: "APPROVED", emailSent: false };
  }

  const allowBypass =
    process.env.NODE_ENV !== "production" &&
    options?.bypassMpStatusCheck === true;

  let rawPayload: unknown = { devSimulated: true };

  if (!allowBypass) {
    const mpPayment = await getMercadoPagoPayment(mpPaymentId);
    const mappedStatus = mapMpStatusToPaymentStatus(mpPayment.status);

    if (mappedStatus !== "APPROVED") {
      if (mappedStatus !== payment.status) {
        await prisma.payment.update({
          where: { id: payment.id },
          data: {
            status: mappedStatus,
            raw: mpPayment.raw as Prisma.InputJsonValue,
          },
        });
      }
      return { found: true, status: mappedStatus, emailSent: false };
    }
    rawPayload = mpPayment.raw;
  }

  const targetPlanId = payment.planId as PlanId;
  const candidatePlans: PlanId[] = [targetPlanId];
  if (payment.story.status === "PAID" && isPlanId(payment.story.planId)) {
    candidatePlans.push(payment.story.planId);
  }
  const effectivePlanId = getEffectivePlan(candidatePlans) ?? targetPlanId;

  // Atomically claim deliveryEmailSentAt and update Story in a single transaction
  // so a failed Story update rolls back the claim and never downgrades Story.planId.
  const now = new Date();
  const paidAt = payment.story.paidAt ?? now;
  const editUntil = computeEditUntil(effectivePlanId, paidAt);

  const txResult = await prisma.$transaction(async (tx) => {
    const claimed = await tx.payment.updateMany({
      where: {
        id: payment.id,
        deliveryEmailSentAt: null,
      },
      data: {
        status: "APPROVED",
        deliveryEmailSentAt: now,
        raw: rawPayload as Prisma.InputJsonValue,
      },
    });

    if (claimed.count === 0) {
      return { claimed: false as const };
    }

    await tx.story.update({
      where: { id: payment.storyId },
      data: {
        status: "PAID",
        planId: effectivePlanId,
        paidAt,
        editUntil,
      },
    });

    return { claimed: true as const };
  });

  if (!txResult.claimed) {
    return { found: true, status: "APPROVED", emailSent: false };
  }

  revalidateTag(`story:${payment.story.shortCode}`, { expire: 0 });

  const appUrl = resolveAppUrl();
  const domain = resolveDomain(appUrl);
  const plan = getPlan(effectivePlanId);
  const isUpgrade = payment.kind === "UPGRADE";
  const storyLabel =
    payment.story.recipientNames.length > 0
      ? payment.story.recipientNames.join(" & ")
      : undefined;

  // Notify admin on approved payment (best-effort, never blocks customer delivery)
  const adminNotifyEmail = process.env.ADMIN_NOTIFICATION_EMAIL?.trim();
  if (adminNotifyEmail) {
    try {
      const formattedValue = `R$ ${(payment.amountCents / 100).toFixed(2).replace(".", ",")}`;
      await sendEmail({
        to: adminNotifyEmail,
        subject: `[Recordarme] ${isUpgrade ? "Upgrade" : "Nova venda"}! ${formattedValue} — ${plan.name} (${payment.story.shortCode})`,
        react: AdminPaymentEmail({
          shortCode: payment.story.shortCode,
          planName: plan.name,
          amountCents: payment.amountCents,
          isUpgrade,
          occasionId: payment.story.occasionId,
          recipientLabel: storyLabel,
          creatorEmail: payment.story.creatorEmail,
          storyUrl: `${appUrl}/h/${payment.story.shortCode}`,
          adminUrl: `${appUrl}/admin`,
        }),
      });
    } catch (notifyErr) {
      console.error("Failed to send admin payment notification email:", notifyErr);
    }
  }

  if (!payment.story.creatorEmail) {
    return { found: true, status: "APPROVED", emailSent: false };
  }

  try {
    const { rawToken } = await issueMagicToken({
      storyId: payment.storyId,
      email: payment.story.creatorEmail,
      purpose: "EDIT",
      expiresAt: editUntil,
    });

    const editUrl = `${appUrl}/editar?token=${rawToken}&purpose=EDIT`;
    const qrAssets = await generateQrAssets(payment.story.shortCode, domain);

    await sendEmail({
      to: payment.story.creatorEmail,
      subject: isUpgrade
        ? `Upgrade para o plano ${plan.name} confirmado — Recordarme`
        : "Carta lacrada! Sua história no Recordarme está no ar (com QR Code A6)",
      react: DeliveryEmail({
        storyUrl: qrAssets.shortUrl,
        editUrl,
        planName: plan.name,
        isUpgrade,
        storyLabel,
        editUntil,
      }),
      attachments: [
        {
          filename: `recordarme-${payment.story.shortCode}.png`,
          content: qrAssets.pngBuffer,
          contentType: "image/png",
        },
        {
          filename: `recordarme-${payment.story.shortCode}-a6.pdf`,
          content: qrAssets.pdfA6Buffer,
          contentType: "application/pdf",
        },
      ],
    });
  } catch (error) {
    // Release claim so a webhook retry or polling fallback can re-send the email
    await prisma.payment.update({
      where: { id: payment.id },
      data: { deliveryEmailSentAt: null },
    });
    throw error;
  }

  const metaPixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim();
  const metaCapiToken = process.env.META_CAPI_ACCESS_TOKEN?.trim();
  if (
    payment.story.marketingConsent === true &&
    metaPixelId &&
    metaCapiToken
  ) {
    await sendMetaConversionPurchase({
      pixelId: metaPixelId,
      accessToken: metaCapiToken,
      eventId: payment.id,
      email: payment.story.creatorEmail,
      valueCents: payment.amountCents,
      currency: "BRL",
      eventSourceUrl: `${appUrl}/h/${payment.story.shortCode}`,
    });
  }

  await trackServerFunnelEvent("payment_approved", payment.storyId, {
    planId: effectivePlanId,
    amountCents: payment.amountCents,
    kind: payment.kind,
  });

  return { found: true, status: "APPROVED", emailSent: true };
}
