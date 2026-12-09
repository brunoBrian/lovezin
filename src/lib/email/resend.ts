import "server-only";
import { render } from "@react-email/components";
import type { ReactElement } from "react";
import { Resend } from "resend";

const DEFAULT_FROM_EMAIL = "Recordarme <oi@recordarme.com.br>";

export interface EmailAttachment {
  filename: string;
  content: Buffer | string;
  contentType?: string;
}

export interface SendEmailParams {
  to: string | string[];
  subject: string;
  react?: ReactElement;
  html?: string;
  text?: string;
  from?: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}

export interface SendEmailResult {
  id: string;
}

/**
 * Sends a transactional email via Resend.
 * Pre-renders React Email elements to HTML so rendering works reliably across
 * server runtimes and test environments.
 */
export async function sendEmail(
  params: SendEmailParams
): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("RESEND_API_KEY environment variable is required");
  }

  const from =
    params.from?.trim() ||
    process.env.RESEND_FROM_EMAIL?.trim() ||
    DEFAULT_FROM_EMAIL;

  let html = params.html;
  if (!html && params.react) {
    html = await render(params.react);
  }

  if (!html && !params.text) {
    throw new Error("sendEmail requires at least one of `react`, `html`, or `text`");
  }

  const recipients = Array.isArray(params.to) ? params.to : [params.to];
  const resend = new Resend(apiKey);

  const payload = {
    from,
    to: recipients,
    subject: params.subject,
    ...(html ? { html } : {}),
    ...(params.text ? { text: params.text } : {}),
    ...(params.replyTo ? { replyTo: params.replyTo } : {}),
    ...(params.attachments?.length ? { attachments: params.attachments } : {}),
  } as Parameters<Resend["emails"]["send"]>[0];

  const { data, error } = await resend.emails.send(payload);

  if (error || !data) {
    throw new Error(
      `Failed to send email via Resend: ${error?.message ?? "unknown error"}`
    );
  }

  return { id: data.id };
}
