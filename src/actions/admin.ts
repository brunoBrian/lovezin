"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ADMIN_SESSION_COOKIE,
  getAdminCookieOptions,
  isAdminAuthenticated,
  isAdminEnvConfigured,
  normalizeCpf,
  signAdminSessionToken,
  verifyAdminCredentials,
} from "@/lib/admin-auth";
import { prisma } from "@/lib/db";
import { DeliveryEmail } from "@/lib/email/delivery-email";
import { DiscountOfferEmail } from "@/lib/email/discount-offer-email";
import { ExpiredPixEmail } from "@/lib/email/expired-pix-email";
import { MagicLinkEmail } from "@/lib/email/magic-link-email";
import { sendEmail } from "@/lib/email/resend";
import { issueMagicToken } from "@/lib/magic-token";
import { PLANS, type PlanId } from "@/lib/plans";
import { generateQrAssets } from "@/lib/qr/generate-a6";
import {
  generateRecoveryMessages,
  type RecoveryMessagesResult,
} from "@/lib/ai/narrator";
import { isAiConfigured } from "@/lib/ai/provider";
import { getOccasion } from "@/occasions";
import { getStorage } from "@/lib/storage";

export interface AdminLoginState {
  status: "idle" | "error" | "authenticated";
  message: string;
}

export async function adminLoginAction(
  _prevState: AdminLoginState,
  formData: FormData
): Promise<AdminLoginState> {
  const rawCpf = formData.get("cpf");
  const rawPassword = formData.get("password");

  const cpf = typeof rawCpf === "string" ? rawCpf : "";
  const password = typeof rawPassword === "string" ? rawPassword : "";

  if (!isAdminEnvConfigured()) {
    return {
      status: "error",
      message:
        "Admin não configurado. Defina ADMIN_CPF e ADMIN_PASSWORD nas variáveis de ambiente.",
    };
  }

  if (normalizeCpf(cpf).length !== 11) {
    return {
      status: "error",
      message: "Informe um CPF válido com 11 dígitos.",
    };
  }

  if (password.length === 0) {
    return {
      status: "error",
      message: "Informe a senha de acesso.",
    };
  }

  if (!verifyAdminCredentials(cpf, password)) {
    return {
      status: "error",
      message: "CPF ou senha inválidos.",
    };
  }

  const token = signAdminSessionToken();
  const store = await cookies();
  store.set(ADMIN_SESSION_COOKIE, token, getAdminCookieOptions());

  return {
    status: "authenticated",
    message: "",
  };
}

export async function adminLogoutAction(): Promise<void> {
  const store = await cookies();
  store.delete({
    name: ADMIN_SESSION_COOKIE,
    path: "/admin",
  });
  redirect("/admin");
}

export interface AdminResendEmailResult {
  ok: boolean;
  message: string;
}

function getAppUrl(): string {
  const raw = process.env.APP_URL?.trim() || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

/**
 * Re-sends the delivery email (with QR Code + A6 PDF + edit link) for PAID stories,
 * or the resume magic-link email for DRAFT / AWAITING_PAYMENT stories.
 */
export async function adminResendStoryEmailAction(
  storyId: string
): Promise<AdminResendEmailResult> {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return {
      ok: false,
      message: "Sessão administrativa expirada. Faça login novamente.",
    };
  }

  const story = await prisma.story.findUnique({
    where: { id: storyId },
    select: {
      id: true,
      shortCode: true,
      status: true,
      planId: true,
      creatorEmail: true,
      recipientNames: true,
      editUntil: true,
    },
  });

  if (!story) {
    return { ok: false, message: "História não encontrada." };
  }

  const email = story.creatorEmail?.trim().toLowerCase();
  if (!email) {
    return {
      ok: false,
      message: "Esta história não possui e-mail cadastrado.",
    };
  }

  const appUrl = getAppUrl();

  try {
    if (story.status === "PAID") {
      const planId =
        story.planId && story.planId in PLANS
          ? (story.planId as PlanId)
          : "completo";
      const planName = PLANS[planId].name;

      const { rawToken } = await issueMagicToken({
        storyId: story.id,
        email,
        purpose: "EDIT",
        expiresAt: story.editUntil,
      });

      const storyUrl = `${appUrl}/h/${story.shortCode}`;
      const editUrl = `${appUrl}/editar?token=${rawToken}&purpose=EDIT`;
      const storyLabel =
        story.recipientNames.length > 0
          ? story.recipientNames.join(" & ")
          : undefined;

      const qr = await generateQrAssets(story.shortCode, appUrl);

      await sendEmail({
        to: email,
        subject: "Sua história no Recordarme está pronta!",
        react: DeliveryEmail({
          storyUrl,
          editUrl,
          planName,
          storyLabel,
          editUntil: story.editUntil,
        }),
        attachments: [
          {
            filename: `recordarme-qr-${story.shortCode}.png`,
            content: qr.pngBuffer,
            contentType: "image/png",
          },
          {
            filename: `recordarme-cartao-a6-${story.shortCode}.pdf`,
            content: qr.pdfA6Buffer,
            contentType: "application/pdf",
          },
        ],
      });

      return {
        ok: true,
        message: `E-mail de entrega reenviado para ${email}.`,
      };
    }

    const { rawToken } = await issueMagicToken({
      storyId: story.id,
      email,
      purpose: "RESUME",
      expiresAt: null,
    });

    const resumeUrl = `${appUrl}/editar?token=${rawToken}&purpose=RESUME`;

    await sendEmail({
      to: email,
      subject: "Continue sua história no Recordarme",
      react: MagicLinkEmail({
        purpose: "RESUME",
        url: resumeUrl,
      }),
    });

    return {
      ok: true,
      message: `Link de retomada reenviado para ${email}.`,
    };
  } catch (err) {
    console.error("Admin resend story email failed:", err);
    return {
      ok: false,
      message:
        "Falha ao enviar o e-mail. Verifique a configuração do Resend.",
    };
  }
}

export interface AdminDiscountOfferResult {
  ok: boolean;
  message: string;
  discountPercent?: number;
  discountExpiresAtIso?: string;
}

/**
 * Applies a direct percentage discount to a non-PAID story and emails the
 * creator a magic resume link with the discount automatically applied.
 */
export async function adminSendDiscountOfferAction(
  storyId: string,
  discountPercent: number,
  validHours: number = 48
): Promise<AdminDiscountOfferResult> {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return {
      ok: false,
      message: "Sessão administrativa expirada. Faça login novamente.",
    };
  }

  const pct = Math.round(discountPercent);
  if (!Number.isFinite(pct) || pct < 5 || pct > 80) {
    return {
      ok: false,
      message: "Escolha um desconto entre 5% e 80%.",
    };
  }

  const hours = Math.max(1, Math.min(168, Math.round(validHours)));

  const story = await prisma.story.findUnique({
    where: { id: storyId },
    select: {
      id: true,
      status: true,
      creatorEmail: true,
      recipientNames: true,
    },
  });

  if (!story) {
    return { ok: false, message: "História não encontrada." };
  }

  if (story.status === "PAID") {
    return {
      ok: false,
      message: "Esta história já foi paga.",
    };
  }

  const email = story.creatorEmail?.trim().toLowerCase();
  if (!email) {
    return {
      ok: false,
      message: "Esta história não possui e-mail cadastrado.",
    };
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + hours * 60 * 60 * 1000);

  await prisma.story.update({
    where: { id: story.id },
    data: {
      discountPercent: pct,
      discountExpiresAt: expiresAt,
      reminderSentAt: now,
    },
  });

  const { rawToken } = await issueMagicToken({
    storyId: story.id,
    email,
    purpose: "RESUME",
    expiresAt: null,
  });

  const resumeUrl = `${getAppUrl()}/editar?token=${rawToken}&purpose=RESUME`;
  const storyLabel =
    story.recipientNames.length > 0
      ? story.recipientNames.join(" & ")
      : undefined;

  try {
    await sendEmail({
      to: email,
      subject: `Presente especial: ${pct}% OFF para finalizar sua história no Recordarme`,
      react: DiscountOfferEmail({
        resumeUrl,
        discountPercent: pct,
        expiresAt,
        storyLabel,
      }),
    });
  } catch (err) {
    console.error("Admin send discount offer email failed:", err);
    return {
      ok: false,
      message:
        "Desconto salvo no rascunho, mas houve falha ao enviar o e-mail pelo Resend.",
    };
  }

  return {
    ok: true,
    message: `Oferta de ${pct}% OFF enviada para ${email}!`,
    discountPercent: pct,
    discountExpiresAtIso: expiresAt.toISOString(),
  };
}

/**
 * Re-sends a payment reminder email with a fresh RESUME magic link.
 */
export async function adminSendPaymentReminderAction(
  storyId: string
): Promise<AdminResendEmailResult> {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return {
      ok: false,
      message: "Sessão administrativa expirada. Faça login novamente.",
    };
  }

  const story = await prisma.story.findUnique({
    where: { id: storyId },
    select: {
      id: true,
      status: true,
      creatorEmail: true,
      recipientNames: true,
    },
  });

  if (!story) {
    return { ok: false, message: "História não encontrada." };
  }
  if (story.status === "PAID") {
    return { ok: false, message: "Esta história já foi paga." };
  }

  const email = story.creatorEmail?.trim().toLowerCase();
  if (!email) {
    return { ok: false, message: "Esta história não possui e-mail cadastrado." };
  }

  const { rawToken } = await issueMagicToken({
    storyId: story.id,
    email,
    purpose: "RESUME",
    expiresAt: null,
  });

  const resumeUrl = `${getAppUrl()}/editar?token=${rawToken}&purpose=RESUME`;
  const storyLabel =
    story.recipientNames.length > 0
      ? story.recipientNames.join(" & ")
      : undefined;

  try {
    await sendEmail({
      to: email,
      subject: "Finalize o pagamento da sua história no Recordarme",
      react: ExpiredPixEmail({ resumeUrl, storyLabel }),
    });

    await prisma.story.update({
      where: { id: story.id },
      data: { reminderSentAt: new Date() },
    });

    return {
      ok: true,
      message: `Lembrete de pagamento enviado para ${email}.`,
    };
  } catch (err) {
    console.error("Admin send payment reminder failed:", err);
    return {
      ok: false,
      message: "Falha ao enviar o lembrete. Verifique o Resend.",
    };
  }
}

export interface AdminCopyLinkResult {
  ok: boolean;
  url?: string;
  message: string;
}

/**
 * Generates/returns a shareable link for WhatsApp support:
 * public `/h/[shortCode]` for PAID stories, or a fresh RESUME magic link for drafts.
 */
export async function adminGetShareableLinkAction(
  storyId: string
): Promise<AdminCopyLinkResult> {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return { ok: false, message: "Sessão administrativa expirada." };
  }

  const story = await prisma.story.findUnique({
    where: { id: storyId },
    select: {
      id: true,
      shortCode: true,
      status: true,
      creatorEmail: true,
    },
  });

  if (!story) {
    return { ok: false, message: "História não encontrada." };
  }

  const appUrl = getAppUrl();

  if (story.status === "PAID") {
    return {
      ok: true,
      url: `${appUrl}/h/${story.shortCode}`,
      message: "Link público copiado!",
    };
  }

  const { rawToken } = await issueMagicToken({
    storyId: story.id,
    email: story.creatorEmail?.trim().toLowerCase() || "admin@recordarme.com.br",
    purpose: "RESUME",
    expiresAt: null,
  });

  return {
    ok: true,
    url: `${appUrl}/editar?token=${rawToken}&purpose=RESUME`,
    message: "Link de retomada copiado!",
  };
}

/**
 * Clears the surprise PIN on a story (support action when a customer forgets it).
 */
export async function adminClearPinAction(
  storyId: string
): Promise<AdminResendEmailResult> {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return { ok: false, message: "Sessão administrativa expirada." };
  }

  const story = await prisma.story.findUnique({
    where: { id: storyId },
    select: { id: true, shortCode: true },
  });

  if (!story) {
    return { ok: false, message: "História não encontrada." };
  }

  await prisma.story.update({
    where: { id: story.id },
    data: {
      surprisePinHash: null,
      pinFailedAttempts: 0,
      pinLockedUntil: null,
    },
  });

  revalidateTag(`story:${story.shortCode}`, { expire: 0 });
  revalidatePath("/admin");

  return { ok: true, message: "PIN removido com sucesso." };
}

/**
 * Manually marks a story as PAID (courtesy, influencer, or off-platform payment).
 */
export async function adminGrantManualPaidAction(
  storyId: string,
  planId: PlanId
): Promise<AdminResendEmailResult> {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return { ok: false, message: "Sessão administrativa expirada." };
  }

  if (!(planId in PLANS)) {
    return { ok: false, message: "Plano inválido." };
  }

  const story = await prisma.story.findUnique({
    where: { id: storyId },
    select: { id: true, shortCode: true, status: true },
  });

  if (!story) {
    return { ok: false, message: "História não encontrada." };
  }

  const plan = PLANS[planId];
  const now = new Date();
  const editUntil =
    plan.editWindowDays !== null
      ? new Date(now.getTime() + plan.editWindowDays * 24 * 60 * 60 * 1000)
      : null;

  await prisma.story.update({
    where: { id: story.id },
    data: {
      status: "PAID",
      planId,
      paidAt: now,
      editUntil,
    },
  });

  revalidateTag(`story:${story.shortCode}`, { expire: 0 });
  revalidatePath("/admin");

  return {
    ok: true,
    message: `História liberada manualmente no plano ${plan.name}!`,
  };
}

/**
 * Permanently deletes a story and its uploaded media objects from storage.
 */
export async function adminDeleteStoryAction(
  storyId: string
): Promise<AdminResendEmailResult> {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return { ok: false, message: "Sessão administrativa expirada." };
  }

  const story = await prisma.story.findUnique({
    where: { id: storyId },
    select: {
      id: true,
      shortCode: true,
      media: { select: { storageKey: true } },
    },
  });

  if (!story) {
    return { ok: false, message: "História não encontrada." };
  }

  if (story.media.length > 0) {
    const storage = getStorage();
    await Promise.allSettled(
      story.media.map((m) => storage.delete(m.storageKey))
    );
  }

  await prisma.story.delete({ where: { id: story.id } });

  revalidateTag(`story:${story.shortCode}`, { expire: 0 });
  revalidatePath("/admin");

  return { ok: true, message: "História excluída permanentemente." };
}

export interface AdminAiRecoveryResult {
  ok: boolean;
  message: string;
  data?: RecoveryMessagesResult & {
    shareUrl: string;
    recipientEmail: string | null;
  };
}

/**
 * Generates personalized WhatsApp and E-mail recovery copy using AI
 * based on the actual saved progress of a draft/unpaid story.
 */
export async function adminGenerateRecoveryMessagesAction(
  storyId: string,
  discountPercent?: number | null
): Promise<AdminAiRecoveryResult> {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return { ok: false, message: "Sessão administrativa expirada." };
  }

  if (!isAiConfigured()) {
    return {
      ok: false,
      message: "IA não configurada neste ambiente.",
    };
  }

  const story = await prisma.story.findUnique({
    where: { id: storyId },
    select: {
      id: true,
      shortCode: true,
      occasionId: true,
      status: true,
      creatorName: true,
      creatorEmail: true,
      recipientNames: true,
      dedication: true,
      discountPercent: true,
      _count: {
        select: {
          moments: true,
          media: true,
        },
      },
    },
  });

  if (!story) {
    return { ok: false, message: "História não encontrada." };
  }

  const appUrl = getAppUrl();

  let shareUrl: string;
  if (story.status === "PAID") {
    shareUrl = `${appUrl}/h/${story.shortCode}`;
  } else {
    const { rawToken } = await issueMagicToken({
      storyId: story.id,
      email:
        story.creatorEmail?.trim().toLowerCase() || "admin@recordarme.com.br",
      purpose: "RESUME",
      expiresAt: null,
    });
    shareUrl = `${appUrl}/editar?token=${rawToken}&purpose=RESUME`;
  }

  const occasion = getOccasion(story.occasionId);
  const effectiveDiscount =
    typeof discountPercent === "number" && discountPercent > 0
      ? discountPercent
      : story.discountPercent ?? null;

  try {
    const generated = await generateRecoveryMessages({
      creatorName: story.creatorName,
      recipientNames: story.recipientNames,
      occasionLabel: occasion?.label ?? story.occasionId,
      status: story.status,
      photoCount: story._count.media,
      momentCount: story._count.moments,
      hasDedication: Boolean(story.dedication?.trim()),
      discountPercent: effectiveDiscount,
      shareUrl,
    });

    return {
      ok: true,
      message: "Mensagens personalizadas geradas com IA!",
      data: {
        whatsappMessage: generated.whatsappMessage,
        emailSubject: generated.emailSubject,
        emailBody: generated.emailBody,
        shareUrl,
        recipientEmail: story.creatorEmail,
      },
    };
  } catch {
    return {
      ok: false,
      message: "Não foi possível gerar as mensagens com IA agora.",
    };
  }
}
