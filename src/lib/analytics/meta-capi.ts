import "server-only";
import { createHash } from "node:crypto";

const META_GRAPH_API_VERSION = "v21.0";

export interface SendMetaConversionPurchaseParams {
  pixelId: string;
  accessToken: string;
  eventId: string;
  email: string;
  valueCents: number;
  currency?: string;
  eventSourceUrl?: string;
}

/**
 * Normalizes (trim + lowercase) and hashes an email address using SHA-256 hex
 * as required by Meta Conversions API `user_data.em`.
 */
export function hashEmailSha256(email: string): string {
  return createHash("sha256")
    .update(email.trim().toLowerCase())
    .digest("hex");
}

/**
 * Dispatches a server-side `Purchase` event to Meta Conversions API.
 * Best-effort: logs errors and returns `{ ok: false }` without throwing.
 */
export async function sendMetaConversionPurchase(
  params: SendMetaConversionPurchaseParams
): Promise<{ ok: boolean }> {
  const pixelId = params.pixelId.trim();
  const accessToken = params.accessToken.trim();
  const eventId = params.eventId.trim();
  const email = params.email.trim();

  if (!pixelId || !accessToken || !eventId || !email) {
    return { ok: false };
  }

  const value = Number((params.valueCents / 100).toFixed(2));
  const currency = params.currency ?? "BRL";
  const eventTime = Math.floor(Date.now() / 1000);

  const eventPayload: Record<string, unknown> = {
    event_name: "Purchase",
    event_time: eventTime,
    event_id: eventId,
    action_source: "website",
    user_data: {
      em: [hashEmailSha256(email)],
    },
    custom_data: {
      value,
      currency,
    },
  };

  if (params.eventSourceUrl) {
    eventPayload.event_source_url = params.eventSourceUrl;
  }

  const endpoint = `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        data: [eventPayload],
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");
      console.error(
        `Meta CAPI Purchase failed (${response.status}): ${errorBody}`
      );
      return { ok: false };
    }

    return { ok: true };
  } catch (error) {
    console.error("Meta CAPI Purchase request error:", error);
    return { ok: false };
  }
}
