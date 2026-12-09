import { createHash } from "node:crypto";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mswServer } from "@/test/msw/server";

const { prismaMock, revalidateTagMock } = vi.hoisted(() => {
  const prismaMock = {
    payment: {
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    story: {
      update: vi.fn(),
    },
    accessToken: {
      create: vi.fn(),
    },
    $transaction: vi.fn(
      async <T>(fn: (tx: typeof prismaMock) => Promise<T>): Promise<T> =>
        fn(prismaMock)
    ),
  };

  const revalidateTagMock = vi.fn();

  return { prismaMock, revalidateTagMock };
});

vi.mock("next/cache", () => ({
  revalidateTag: revalidateTagMock,
}));

vi.mock("@/lib/db", () => ({
  prisma: prismaMock,
}));

import { CONSENT_COOKIE_NAME } from "./consent";
import { trackFunnelEvent, trackServerFunnelEvent } from "./events";
import { hashEmailSha256, sendMetaConversionPurchase } from "./meta-capi";
import { confirmApprovedPayment } from "@/lib/payments/mercadopago";

describe("Analytics, Meta CAPI & Funnel Events", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.SESSION_SECRET = "test-session-secret-32-bytes-minimum!!";
    process.env.MERCADO_PAGO_ACCESS_TOKEN = "APP_USR-test-token-123";
    process.env.RESEND_API_KEY = "re_test_123456789";
    process.env.RESEND_FROM_EMAIL = "Recordarme <oi@recordarme.com.br>";
    process.env.APP_URL = "https://recordarme.com.br";
    process.env.NEXT_PUBLIC_META_PIXEL_ID = "123456789012345";
    process.env.META_CAPI_ACCESS_TOKEN = "meta-capi-test-token";
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_key_123";
    process.env.NEXT_PUBLIC_POSTHOG_HOST = "https://us.i.posthog.com";

    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation(
      async <T>(fn: (tx: typeof prismaMock) => Promise<T>): Promise<T> =>
        fn(prismaMock)
    );
    document.cookie = `${CONSENT_COOKIE_NAME}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    delete (window as unknown as Record<string, unknown>).posthog;
    delete (window as unknown as Record<string, unknown>).fbq;
    delete (window as unknown as Record<string, unknown>).gtag;
  });

  it("hashEmailSha256 trims, lowercases, and hashes email with SHA-256", () => {
    const expected = createHash("sha256")
      .update("ana@example.com")
      .digest("hex");
    expect(hashEmailSha256("  Ana@Example.COM ")).toBe(expected);
  });

  it("sendMetaConversionPurchase sends SHA-256 lowercase email, value in BRL, and event_id", async () => {
    const capturedPayloads: Array<Record<string, unknown>> = [];

    mswServer.use(
      http.post(
        "https://graph.facebook.com/v21.0/123456789012345/events",
        async ({ request }) => {
          const url = new URL(request.url);
          expect(url.searchParams.get("access_token")).toBe(
            "meta-capi-test-token"
          );
          const body = (await request.json()) as Record<string, unknown>;
          capturedPayloads.push(body);
          return HttpResponse.json({ events_received: 1 }, { status: 200 });
        }
      )
    );

    const result = await sendMetaConversionPurchase({
      pixelId: "123456789012345",
      accessToken: "meta-capi-test-token",
      eventId: "pay_meta_1",
      email: "  Ana@Example.COM ",
      valueCents: 3490,
      currency: "BRL",
      eventSourceUrl: "https://recordarme.com.br/h/abc12345",
    });

    expect(result.ok).toBe(true);
    expect(capturedPayloads).toHaveLength(1);
    const data = (capturedPayloads[0]!.data as Array<Record<string, unknown>>)[0]!;
    expect(data.event_name).toBe("Purchase");
    expect(data.event_id).toBe("pay_meta_1");
    expect(data.action_source).toBe("website");
    expect(data.event_source_url).toBe("https://recordarme.com.br/h/abc12345");
    expect(data.user_data).toEqual({
      em: [hashEmailSha256("ana@example.com")],
    });
    expect(data.custom_data).toEqual({
      value: 34.9,
      currency: "BRL",
    });
  });

  it("sendMetaConversionPurchase handles Graph API 500 errors gracefully without throwing", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    mswServer.use(
      http.post(
        "https://graph.facebook.com/v21.0/123456789012345/events",
        () =>
          HttpResponse.json(
            { error: { message: "Internal error" } },
            { status: 500 }
          )
      )
    );

    const result = await sendMetaConversionPurchase({
      pixelId: "123456789012345",
      accessToken: "meta-capi-test-token",
      eventId: "pay_meta_err",
      email: "ana@example.com",
      valueCents: 1990,
      currency: "BRL",
    });

    expect(result.ok).toBe(false);
    errorSpy.mockRestore();
  });

  it("confirmApprovedPayment dispatches Meta CAPI Purchase when story.marketingConsent is true", async () => {
    const metaPayloads: Array<Record<string, unknown>> = [];
    const posthogPayloads: Array<Record<string, unknown>> = [];

    mswServer.use(
      http.get("https://api.mercadopago.com/v1/payments/7770001", () =>
        HttpResponse.json(
          { id: 7770001, status: "approved", external_reference: "story_c_1" },
          { status: 200 }
        )
      ),
      http.post("https://api.resend.com/emails", () =>
        HttpResponse.json({ id: "email_c_1" }, { status: 200 })
      ),
      http.post(
        "https://graph.facebook.com/v21.0/123456789012345/events",
        async ({ request }) => {
          metaPayloads.push((await request.json()) as Record<string, unknown>);
          return HttpResponse.json({ events_received: 1 }, { status: 200 });
        }
      ),
      http.post("https://us.i.posthog.com/capture/", async ({ request }) => {
        posthogPayloads.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ status: 1 }, { status: 200 });
      })
    );

    prismaMock.payment.findUnique.mockResolvedValue({
      id: "pay_consent_1",
      storyId: "story_c_1",
      kind: "PURCHASE",
      fromPlanId: null,
      planId: "completo",
      amountCents: 3490,
      mpPaymentId: "7770001",
      status: "PENDING",
      deliveryEmailSentAt: null,
      story: {
        id: "story_c_1",
        shortCode: "cns12345",
        status: "AWAITING_PAYMENT",
        planId: null,
        paidAt: null,
        editUntil: null,
        creatorEmail: "ana@example.com",
        recipientNames: ["Ana", "Lucas"],
        marketingConsent: true,
      },
    });
    prismaMock.payment.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.story.update.mockResolvedValue({ id: "story_c_1" });
    prismaMock.accessToken.create.mockResolvedValue({ id: "tok_c_1" });

    const res = await confirmApprovedPayment("7770001");
    expect(res).toEqual({ found: true, status: "APPROVED", emailSent: true });

    expect(metaPayloads).toHaveLength(1);
    const event = (metaPayloads[0]!.data as Array<Record<string, unknown>>)[0]!;
    expect(event.event_id).toBe("pay_consent_1");
    expect(event.custom_data).toEqual({ value: 34.9, currency: "BRL" });

    expect(posthogPayloads).toHaveLength(1);
    expect(posthogPayloads[0]!.event).toBe("payment_approved");
  });

  it("confirmApprovedPayment does NOT call Meta Graph API when story.marketingConsent is false (Review Focus #2)", async () => {
    let metaCalled = false;

    mswServer.use(
      http.get("https://api.mercadopago.com/v1/payments/7770002", () =>
        HttpResponse.json(
          { id: 7770002, status: "approved", external_reference: "story_nc_1" },
          { status: 200 }
        )
      ),
      http.post("https://api.resend.com/emails", () =>
        HttpResponse.json({ id: "email_nc_1" }, { status: 200 })
      ),
      http.post(
        "https://graph.facebook.com/v21.0/123456789012345/events",
        () => {
          metaCalled = true;
          return HttpResponse.json({ events_received: 1 }, { status: 200 });
        }
      ),
      http.post("https://us.i.posthog.com/capture/", () =>
        HttpResponse.json({ status: 1 }, { status: 200 })
      )
    );

    prismaMock.payment.findUnique.mockResolvedValue({
      id: "pay_noconsent_1",
      storyId: "story_nc_1",
      kind: "PURCHASE",
      fromPlanId: null,
      planId: "essencial",
      amountCents: 1990,
      mpPaymentId: "7770002",
      status: "PENDING",
      deliveryEmailSentAt: null,
      story: {
        id: "story_nc_1",
        shortCode: "ncn12345",
        status: "AWAITING_PAYMENT",
        planId: null,
        paidAt: null,
        editUntil: null,
        creatorEmail: "ana@example.com",
        recipientNames: ["Ana", "Lucas"],
        marketingConsent: false,
      },
    });
    prismaMock.payment.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.story.update.mockResolvedValue({ id: "story_nc_1" });
    prismaMock.accessToken.create.mockResolvedValue({ id: "tok_nc_1" });

    const res = await confirmApprovedPayment("7770002");
    expect(res).toEqual({ found: true, status: "APPROVED", emailSent: true });
    expect(metaCalled).toBe(false);
  });

  it("trackFunnelEvent respects consent cookie and strips PII before sending to PostHog", () => {
    const captureMock = vi.fn();
    const fbqMock = vi.fn();
    (window as unknown as Record<string, unknown>).posthog = {
      capture: captureMock,
    };
    (window as unknown as Record<string, unknown>).fbq = fbqMock;

    // Without consent: nothing fires
    trackFunnelEvent("creation_started", { occasionId: "casal" });
    expect(captureMock).not.toHaveBeenCalled();

    // With rejected consent: nothing fires
    document.cookie = `${CONSENT_COOKIE_NAME}=rejected; path=/`;
    trackFunnelEvent("creation_started", { occasionId: "casal" });
    expect(captureMock).not.toHaveBeenCalled();

    // With accepted consent: fires without PII
    document.cookie = `${CONSENT_COOKIE_NAME}=accepted; path=/`;
    trackFunnelEvent("payment_approved", {
      planId: "completo",
      amountCents: 3490,
      paymentId: "pay_123",
      email: "secret@example.com",
      creatorName: "Ana",
    });

    expect(captureMock).toHaveBeenCalledTimes(1);
    expect(captureMock).toHaveBeenCalledWith("payment_approved", {
      planId: "completo",
      amountCents: 3490,
      paymentId: "pay_123",
    });
    expect(fbqMock).toHaveBeenCalledWith(
      "track",
      "Purchase",
      { value: 34.9, currency: "BRL" },
      { eventID: "pay_123" }
    );
  });

  it("trackServerFunnelEvent posts to PostHog HTTP capture without PII", async () => {
    const captured: Array<Record<string, unknown>> = [];
    mswServer.use(
      http.post("https://us.i.posthog.com/capture/", async ({ request }) => {
        captured.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ status: 1 }, { status: 200 });
      })
    );

    await trackServerFunnelEvent("payment_approved", "story_1", {
      planId: "completo",
      email: "should-not-be-sent@example.com",
    });

    expect(captured).toHaveLength(1);
    expect(captured[0]).toEqual({
      api_key: "phc_test_key_123",
      event: "payment_approved",
      distinct_id: "story_1",
      properties: { planId: "completo" },
    });
  });
});
