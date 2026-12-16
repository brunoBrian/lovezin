"use server";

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
import { MagicLinkEmail } from "@/lib/email/magic-link-email";
import { sendEmail } from "@/lib/email/resend";
import { issueMagicToken } from "@/lib/magic-token";
import { PLANS, type PlanId } from "@/lib/plans";
import { generateQrAssets } from "@/lib/qr/generate-a6";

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
