import { hasMarketingConsent } from "./consent";

export const FUNNEL_EVENTS = [
  "landing_view",
  "occasion_selected",
  "creation_started",
  "magic_draft_used",
  "ai_rewrite_used",
  "preview_opened",
  "checkout_started",
  "plan_selected",
  "payment_created",
  "payment_approved",
  "gift_opened",
  "reaction_sent",
] as const;

export type FunnelEventName = (typeof FUNNEL_EVENTS)[number];

const PII_KEYS = new Set([
  "email",
  "payerEmail",
  "creatorEmail",
  "name",
  "creatorName",
  "recipientNames",
  "phone",
]);

interface AnalyticsWindow extends Window {
  posthog?: {
    capture?: (event: string, properties?: Record<string, unknown>) => void;
  };
  fbq?: (...args: unknown[]) => void;
  gtag?: (...args: unknown[]) => void;
  __recordarmeGoogleAdsSendTo?: string;
}

/**
 * Strips any accidental PII keys from event properties before forwarding to analytics.
 */
export function sanitizeEventProps(
  props?: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (!props) {
    return undefined;
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if (!PII_KEYS.has(key) && value !== undefined) {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

/**
 * Client-side funnel event tracker.
 * Only dispatches when the user has explicitly granted consent (`recordarme_consent=accepted`).
 */
export function trackFunnelEvent(
  name: FunnelEventName,
  props?: Record<string, unknown>
): void {
  if (typeof window === "undefined" || !hasMarketingConsent()) {
    return;
  }

  const safeProps = sanitizeEventProps(props);
  const w = window as AnalyticsWindow;

  try {
    w.posthog?.capture?.(name, safeProps);

    if (name === "checkout_started") {
      w.fbq?.("track", "InitiateCheckout");
    }

    if (name === "payment_approved") {
      const amountCents =
        typeof safeProps?.amountCents === "number"
          ? safeProps.amountCents
          : undefined;
      const valueReais =
        amountCents !== undefined
          ? Number((amountCents / 100).toFixed(2))
          : undefined;
      const paymentId =
        typeof safeProps?.paymentId === "string"
          ? safeProps.paymentId
          : undefined;

      if (valueReais !== undefined && paymentId) {
        w.fbq?.(
          "track",
          "Purchase",
          { value: valueReais, currency: "BRL" },
          { eventID: paymentId }
        );

        if (w.__recordarmeGoogleAdsSendTo) {
          w.gtag?.("event", "conversion", {
            send_to: w.__recordarmeGoogleAdsSendTo,
            value: valueReais,
            currency: "BRL",
            transaction_id: paymentId,
          });
        }
      }
    }
  } catch {
    // Analytics must never break user interactions
  }
}

/**
 * Server-side PostHog HTTP capture helper (best-effort, no PII).
 */
export async function trackServerFunnelEvent(
  name: FunnelEventName,
  distinctId: string,
  props?: Record<string, unknown>
): Promise<void> {
  const key = (
    process.env.POSTHOG_KEY ?? process.env.NEXT_PUBLIC_POSTHOG_KEY
  )?.trim();
  if (!key) {
    return;
  }

  const host = (
    process.env.POSTHOG_HOST ??
    process.env.NEXT_PUBLIC_POSTHOG_HOST ??
    "https://us.i.posthog.com"
  )
    .trim()
    .replace(/\/+$/, "");

  try {
    await fetch(`${host}/capture/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        api_key: key,
        event: name,
        distinct_id: distinctId,
        properties: sanitizeEventProps(props) ?? {},
      }),
    });
  } catch {
    // Best-effort: never fail business logic due to analytics
  }
}
