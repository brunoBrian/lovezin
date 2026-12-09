"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { MagicLinkEmail } from "@/lib/email/magic-link-email";
import { sendEmail } from "@/lib/email/resend";
import { issueMagicToken } from "@/lib/magic-token";
import { authorizeStoryMutation } from "./_shared";

export interface MagicLinkFormState {
  status: "idle" | "success" | "error";
  message: string;
}

const RESEND_EDIT_NEUTRAL_MESSAGE =
  "Se encontrarmos histórias editáveis vinculadas a este e-mail, enviaremos o link de edição em instantes.";

const SendResumeLinkSchema = z.object({
  storyId: z.string().trim().min(1),
  email: z.string().trim().email().max(254),
});

const ResendEditLinkSchema = z.object({
  email: z.string().trim().email().max(254),
});

function getAppUrl(): string {
  const raw = process.env.APP_URL?.trim() || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

/**
 * Saves `creatorEmail` on the draft story, issues a 30-day `RESUME` magic
 * token, and sends the resume link via Resend.
 * Compatible with React 19 `useActionState`.
 */
export async function sendResumeLinkAction(
  _prevState: MagicLinkFormState,
  formData: FormData
): Promise<MagicLinkFormState> {
  const parsed = SendResumeLinkSchema.safeParse({
    storyId: formData.get("storyId"),
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Informe um e-mail válido para continuar depois.",
    };
  }

  const auth = await authorizeStoryMutation(parsed.data.storyId);
  if (!auth.ok) {
    return {
      status: "error",
      message: auth.error,
    };
  }

  const normalizedEmail = parsed.data.email.toLowerCase();

  await prisma.story.update({
    where: { id: auth.story.id },
    data: { creatorEmail: normalizedEmail },
  });

  const { rawToken } = await issueMagicToken({
    storyId: auth.story.id,
    email: normalizedEmail,
    purpose: "RESUME",
    expiresAt: null, // defaults to 30 days in issueMagicToken
  });

  const url = `${getAppUrl()}/editar?token=${rawToken}&purpose=RESUME`;

  try {
    await sendEmail({
      to: normalizedEmail,
      subject: "Continue sua história no Recordarme",
      react: MagicLinkEmail({
        purpose: "RESUME",
        url,
      }),
    });
  } catch (err) {
    console.error("Failed to send resume magic link email", err);
    return {
      status: "error",
      message:
        "Não foi possível enviar o e-mail agora. Tente novamente em instantes.",
    };
  }

  return {
    status: "success",
    message:
      "Enviamos um link para o seu e-mail. Você pode continuar sua história em até 30 dias.",
  };
}

/**
 * Re-sends `EDIT` magic links for editable `PAID` stories tied to `email`.
 * Always returns the exact same neutral message whether the email exists or
 * not so account/email existence is never leaked.
 * Compatible with React 19 `useActionState`.
 */
export async function resendEditLinkAction(
  _prevState: MagicLinkFormState,
  formData: FormData
): Promise<MagicLinkFormState> {
  const parsed = ResendEditLinkSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Informe um e-mail válido.",
    };
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const now = new Date();

  const stories = await prisma.story.findMany({
    where: {
      creatorEmail: normalizedEmail,
      status: "PAID",
      OR: [{ editUntil: null }, { editUntil: { gt: now } }],
    },
    orderBy: { paidAt: "desc" },
    take: 5,
    select: {
      id: true,
      shortCode: true,
      recipientNames: true,
      editUntil: true,
    },
  });

  const appUrl = getAppUrl();

  for (const story of stories) {
    if (story.editUntil !== null && story.editUntil.getTime() <= now.getTime()) {
      continue;
    }

    const { rawToken } = await issueMagicToken({
      storyId: story.id,
      email: normalizedEmail,
      purpose: "EDIT",
      expiresAt: story.editUntil,
    });

    const url = `${appUrl}/editar?token=${rawToken}&purpose=EDIT`;
    const storyLabel =
      story.recipientNames.length > 0
        ? story.recipientNames.join(" & ")
        : undefined;

    try {
      await sendEmail({
        to: normalizedEmail,
        subject: "Seu link de edição no Recordarme",
        react: MagicLinkEmail({
          purpose: "EDIT",
          url,
          storyLabel,
        }),
      });
    } catch (err) {
      console.error("Failed to send edit magic link email", err);
    }
  }

  return {
    status: "success",
    message: RESEND_EDIT_NEUTRAL_MESSAGE,
  };
}
