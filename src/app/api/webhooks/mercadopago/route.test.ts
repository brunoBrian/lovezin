import { createHmac } from "node:crypto";
import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DRAFT_SESSION_COOKIE, signDraftToken } from "@/lib/session";
import { mswServer } from "@/test/msw/server";

const { cookieStore, prismaMock, revalidateTagMock } = vi.hoisted(() => {
  const cookiesMap = new Map<string, string>();
  const cookieStore = {
    map: cookiesMap,
    get: vi.fn((name: string) => {
      const value = cookiesMap.get(name);
      return value !== undefined ? { name, value } : undefined;
    }),
    set: vi.fn(),
    reset() {
      cookiesMap.clear();
      this.get.mockClear();
      this.set.mockClear();
    },
  };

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

  return { cookieStore, prismaMock, revalidateTagMock };
});

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => cookieStore),
}));

vi.mock("next/cache", () => ({
  revalidateTag: revalidateTagMock,
}));

vi.mock("@/lib/db", () => ({
  prisma: prismaMock,
}));

import { checkPaymentStatusAction } from "@/actions/checkout";
import { POST } from "./route";

function buildSignedWebhookRequest(params: {
  dataId: string;
  requestId?: string;
  ts?: string;
  secret?: string;
  signatureOverride?: string;
}): NextRequest {
  const requestId = params.requestId ?? "req-uuid-1234";
  const ts = params.ts ?? "1733596000";
  const secret = params.secret ?? "whsec_test_secret_value";

  const manifest = `id:${params.dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const v1 = createHmac("sha256", secret).update(manifest).digest("hex");
  const signature = params.signatureOverride ?? `ts=${ts},v1=${v1}`;

  return new NextRequest(
    `https://recordarme.com.br/api/webhooks/mercadopago?data.id=${params.dataId}&type=payment`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-signature": signature,
        "x-request-id": requestId,
      },
      body: JSON.stringify({
        type: "payment",
        action: "payment.updated",
        data: { id: params.dataId },
      }),
    }
  );
}

describe("POST /api/webhooks/mercadopago", () => {
  const originalEnv = {
    SESSION_SECRET: process.env.SESSION_SECRET,
    MERCADO_PAGO_ACCESS_TOKEN: process.env.MERCADO_PAGO_ACCESS_TOKEN,
    MERCADO_PAGO_WEBHOOK_SECRET: process.env.MERCADO_PAGO_WEBHOOK_SECRET,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL,
    APP_URL: process.env.APP_URL,
  };

  beforeEach(() => {
    process.env.SESSION_SECRET = "test-session-secret-32-bytes-minimum!!";
    process.env.MERCADO_PAGO_ACCESS_TOKEN = "APP_USR-test-token-123";
    process.env.MERCADO_PAGO_WEBHOOK_SECRET = "whsec_test_secret_value";
    process.env.RESEND_API_KEY = "re_test_123456789";
    process.env.RESEND_FROM_EMAIL = "Recordarme <oi@recordarme.com.br>";
    process.env.APP_URL = "https://recordarme.com.br";
    cookieStore.reset();
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation(
      async <T>(fn: (tx: typeof prismaMock) => Promise<T>): Promise<T> =>
        fn(prismaMock)
    );
  });

  afterEach(() => {
    process.env.SESSION_SECRET = originalEnv.SESSION_SECRET;
    process.env.MERCADO_PAGO_ACCESS_TOKEN =
      originalEnv.MERCADO_PAGO_ACCESS_TOKEN;
    process.env.MERCADO_PAGO_WEBHOOK_SECRET =
      originalEnv.MERCADO_PAGO_WEBHOOK_SECRET;
    process.env.RESEND_API_KEY = originalEnv.RESEND_API_KEY;
    process.env.RESEND_FROM_EMAIL = originalEnv.RESEND_FROM_EMAIL;
    process.env.APP_URL = originalEnv.APP_URL;
  });

  it("returns HTTP 401 when x-signature is invalid or missing", async () => {
    const invalidReq = buildSignedWebhookRequest({
      dataId: "5550001",
      signatureOverride: "ts=1733596000,v1=deadbeef",
    });

    const invalidRes = await POST(invalidReq);
    expect(invalidRes.status).toBe(401);

    const missingHeaderReq = new NextRequest(
      "https://recordarme.com.br/api/webhooks/mercadopago?data.id=5550001",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: "payment", data: { id: "5550001" } }),
      }
    );
    const missingRes = await POST(missingHeaderReq);
    expect(missingRes.status).toBe(401);
  });

  it("marks Story as PAID with planId, paidAt, editUntil and sends 1 email with PNG + PDF A6 attachments and EDIT magic link", async () => {
    const sentEmails: Array<Record<string, unknown>> = [];

    mswServer.use(
      http.get("https://api.mercadopago.com/v1/payments/5550002", () =>
        HttpResponse.json(
          {
            id: 5550002,
            status: "approved",
            external_reference: "story_ess_1",
          },
          { status: 200 }
        )
      ),
      http.post("https://api.resend.com/emails", async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        sentEmails.push(body);
        return HttpResponse.json({ id: "email_deliv_1" }, { status: 200 });
      })
    );

    prismaMock.payment.findUnique.mockResolvedValue({
      id: "pay_ess_1",
      storyId: "story_ess_1",
      kind: "PURCHASE",
      fromPlanId: null,
      planId: "essencial",
      amountCents: 1990,
      mpPaymentId: "5550002",
      status: "PENDING",
      deliveryEmailSentAt: null,
      story: {
        id: "story_ess_1",
        shortCode: "ess12345",
        status: "AWAITING_PAYMENT",
        planId: null,
        paidAt: null,
        editUntil: null,
        creatorEmail: "ana@example.com",
        recipientNames: ["Ana", "Lucas"],
      },
    });
    prismaMock.payment.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.story.update.mockResolvedValue({ id: "story_ess_1" });
    prismaMock.accessToken.create.mockResolvedValue({ id: "tok_edit_1" });

    const req = buildSignedWebhookRequest({ dataId: "5550002" });
    const res = await POST(req);

    expect(res.status).toBe(200);
    expect(revalidateTagMock).toHaveBeenCalledWith("story:ess12345", {
      expire: 0,
    });

    // Atomic conditional claim on deliveryEmailSentAt: null
    expect(prismaMock.payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "pay_ess_1", deliveryEmailSentAt: null },
        data: expect.objectContaining({
          status: "APPROVED",
          deliveryEmailSentAt: expect.any(Date),
        }),
      })
    );

    // Story marked PAID with planId, paidAt, and 30-day editUntil for essencial
    expect(prismaMock.story.update).toHaveBeenCalledTimes(1);
    const storyUpdateData = prismaMock.story.update.mock.calls[0]![0].data;
    expect(storyUpdateData.status).toBe("PAID");
    expect(storyUpdateData.planId).toBe("essencial");
    expect(storyUpdateData.paidAt).toBeInstanceOf(Date);
    expect(storyUpdateData.editUntil).toBeInstanceOf(Date);
    const diffDays =
      (storyUpdateData.editUntil.getTime() - storyUpdateData.paidAt.getTime()) /
      (24 * 60 * 60 * 1000);
    expect(diffDays).toBeCloseTo(30, 1);

    // EDIT magic link issued
    expect(prismaMock.accessToken.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          storyId: "story_ess_1",
          email: "ana@example.com",
          purpose: "EDIT",
        }),
      })
    );

    // Exactly 1 email sent with PNG + PDF A6 attachments and EDIT link
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]!.to).toEqual(["ana@example.com"]);
    expect(String(sentEmails[0]!.html)).toMatch(
      /https:\/\/recordarme\.com\.br\/editar\?token=[^"&]+(?:&amp;|&)purpose=EDIT/
    );
    expect(String(sentEmails[0]!.html)).toContain(
      "https://recordarme.com.br/q/ess12345"
    );

    const attachments = sentEmails[0]!.attachments as Array<{
      filename: string;
      content: string;
    }>;
    expect(attachments).toHaveLength(2);
    expect(attachments.some((a) => a.filename.endsWith(".png"))).toBe(true);
    expect(attachments.some((a) => a.filename.endsWith(".pdf"))).toBe(true);

    // Verify attachments decode to valid PNG and PDF
    const pngAtt = attachments.find((a) => a.filename.endsWith(".png"))!;
    const pdfAtt = attachments.find((a) => a.filename.endsWith(".pdf"))!;
    const pngBytes = Buffer.from(pngAtt.content, "base64");
    const pdfBytes = Buffer.from(pdfAtt.content, "base64");
    expect(pngBytes.subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    expect(pdfBytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });

  it("is strictly idempotent across duplicate webhooks and concurrent checkPaymentStatusAction (Review Focus #1)", async () => {
    const sentEmails: Array<Record<string, unknown>> = [];

    mswServer.use(
      http.get("https://api.mercadopago.com/v1/payments/5550003", () =>
        HttpResponse.json(
          {
            id: 5550003,
            status: "approved",
            external_reference: "story_idem_1",
          },
          { status: 200 }
        )
      ),
      http.post("https://api.resend.com/emails", async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        sentEmails.push(body);
        return HttpResponse.json({ id: "email_idem_1" }, { status: 200 });
      })
    );

    // Simulate atomic DB row state for deliveryEmailSentAt
    let deliveryEmailSentAt: Date | null = null;
    const paymentRecord = () => ({
      id: "pay_idem_1",
      storyId: "story_idem_1",
      kind: "PURCHASE",
      fromPlanId: null,
      planId: "completo",
      amountCents: 3490,
      mpPaymentId: "5550003",
      status: deliveryEmailSentAt ? "APPROVED" : "PENDING",
      deliveryEmailSentAt,
      story: {
        id: "story_idem_1",
        shortCode: "idem1234",
        status: "AWAITING_PAYMENT",
        planId: null,
        paidAt: null,
        editUntil: null,
        creatorEmail: "ana@example.com",
        recipientNames: ["Ana", "Lucas"],
      },
    });

    prismaMock.payment.findUnique.mockImplementation(async () => paymentRecord());
    prismaMock.payment.updateMany.mockImplementation(
      async ({ where, data }: { where: { deliveryEmailSentAt: null }; data: { deliveryEmailSentAt: Date } }) => {
        if (where.deliveryEmailSentAt === null && deliveryEmailSentAt === null) {
          deliveryEmailSentAt = data.deliveryEmailSentAt;
          return { count: 1 };
        }
        return { count: 0 };
      }
    );
    prismaMock.story.update.mockResolvedValue({ id: "story_idem_1" });
    prismaMock.accessToken.create.mockResolvedValue({ id: "tok_idem_1" });
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_idem_1"));

    // Fire 2 webhooks + 1 authenticated polling checkPaymentStatusAction concurrently
    const [res1, res2, pollRes] = await Promise.all([
      POST(buildSignedWebhookRequest({ dataId: "5550003" })),
      POST(buildSignedWebhookRequest({ dataId: "5550003" })),
      checkPaymentStatusAction("pay_idem_1"),
    ]);

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(pollRes.status).toBe("APPROVED");

    // Email MUST be sent exactly once
    expect(sentEmails).toHaveLength(1);
    expect(prismaMock.story.update).toHaveBeenCalledTimes(1);
  });

  it("updates Story.planId to completo and editUntil to null when UPGRADE webhook is approved", async () => {
    const sentEmails: Array<Record<string, unknown>> = [];

    mswServer.use(
      http.get("https://api.mercadopago.com/v1/payments/5550004", () =>
        HttpResponse.json(
          {
            id: 5550004,
            status: "approved",
            external_reference: "story_upg_1",
          },
          { status: 200 }
        )
      ),
      http.post("https://api.resend.com/emails", async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        sentEmails.push(body);
        return HttpResponse.json({ id: "email_upg_1" }, { status: 200 });
      })
    );

    const originalPaidAt = new Date("2026-11-01T12:00:00.000Z");
    prismaMock.payment.findUnique.mockResolvedValue({
      id: "pay_upg_1",
      storyId: "story_upg_1",
      kind: "UPGRADE",
      fromPlanId: "essencial",
      planId: "completo",
      amountCents: 1500,
      mpPaymentId: "5550004",
      status: "PENDING",
      deliveryEmailSentAt: null,
      story: {
        id: "story_upg_1",
        shortCode: "upgd1234",
        status: "PAID",
        planId: "essencial",
        paidAt: originalPaidAt,
        editUntil: new Date("2026-12-01T12:00:00.000Z"),
        creatorEmail: "ana@example.com",
        recipientNames: ["Ana", "Lucas"],
      },
    });
    prismaMock.payment.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.story.update.mockResolvedValue({ id: "story_upg_1" });
    prismaMock.accessToken.create.mockResolvedValue({ id: "tok_upg_1" });

    const req = buildSignedWebhookRequest({ dataId: "5550004" });
    const res = await POST(req);

    expect(res.status).toBe(200);
    expect(prismaMock.story.update).toHaveBeenCalledWith({
      where: { id: "story_upg_1" },
      data: {
        status: "PAID",
        planId: "completo",
        paidAt: originalPaidAt,
        editUntil: null,
      },
    });
    expect(sentEmails).toHaveLength(1);
  });

  it("resets deliveryEmailSentAt on Resend 500 so a subsequent webhook retry delivers the email", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const deliveredEmails: Array<Record<string, unknown>> = [];
    let emailAttempt = 0;

    mswServer.use(
      http.get("https://api.mercadopago.com/v1/payments/5550005", () =>
        HttpResponse.json(
          {
            id: 5550005,
            status: "approved",
            external_reference: "story_retry_1",
          },
          { status: 200 }
        )
      ),
      http.post("https://api.resend.com/emails", async ({ request }) => {
        emailAttempt += 1;
        if (emailAttempt === 1) {
          return HttpResponse.json(
            { statusCode: 500, name: "application_error", message: "Resend temporary outage" },
            { status: 500 }
          );
        }
        const body = (await request.json()) as Record<string, unknown>;
        deliveredEmails.push(body);
        return HttpResponse.json({ id: "email_retry_ok" }, { status: 200 });
      })
    );

    let deliveryEmailSentAt: Date | null = null;
    let paymentStatus: "PENDING" | "APPROVED" = "PENDING";

    prismaMock.payment.findUnique.mockImplementation(async () => ({
      id: "pay_retry_1",
      storyId: "story_retry_1",
      kind: "PURCHASE",
      fromPlanId: null,
      planId: "completo",
      amountCents: 3490,
      mpPaymentId: "5550005",
      status: paymentStatus,
      deliveryEmailSentAt,
      story: {
        id: "story_retry_1",
        shortCode: "rtry1234",
        status: paymentStatus === "APPROVED" ? "PAID" : "AWAITING_PAYMENT",
        planId: paymentStatus === "APPROVED" ? "completo" : null,
        paidAt: null,
        editUntil: null,
        creatorEmail: "ana@example.com",
        recipientNames: ["Ana", "Lucas"],
      },
    }));

    prismaMock.payment.updateMany.mockImplementation(
      async ({ where, data }: { where: { deliveryEmailSentAt: null }; data: { deliveryEmailSentAt: Date } }) => {
        if (where.deliveryEmailSentAt === null && deliveryEmailSentAt === null) {
          deliveryEmailSentAt = data.deliveryEmailSentAt;
          paymentStatus = "APPROVED";
          return { count: 1 };
        }
        return { count: 0 };
      }
    );

    prismaMock.payment.update.mockImplementation(
      async ({ data }: { data: { deliveryEmailSentAt?: Date | null } }) => {
        if ("deliveryEmailSentAt" in data) {
          deliveryEmailSentAt = data.deliveryEmailSentAt ?? null;
        }
        return { id: "pay_retry_1" };
      }
    );

    prismaMock.story.update.mockResolvedValue({ id: "story_retry_1" });
    prismaMock.accessToken.create.mockResolvedValue({ id: "tok_retry_1" });

    // Attempt 1: Resend 500 -> webhook returns 500 and releases deliveryEmailSentAt claim
    const firstRes = await POST(buildSignedWebhookRequest({ dataId: "5550005" }));
    expect(firstRes.status).toBe(500);
    expect(deliveryEmailSentAt).toBeNull();
    expect(deliveredEmails).toHaveLength(0);

    // Attempt 2: Mercado Pago retries -> Resend 200 -> email delivered successfully
    const retryRes = await POST(buildSignedWebhookRequest({ dataId: "5550005" }));
    expect(retryRes.status).toBe(200);
    expect(deliveryEmailSentAt).toBeInstanceOf(Date);
    expect(deliveredEmails).toHaveLength(1);

    errorSpy.mockRestore();
  });

  it("never downgrades Story.planId or editUntil when a stale lower-tier Pix payment is approved late", async () => {
    const sentEmails: Array<Record<string, unknown>> = [];

    mswServer.use(
      http.get("https://api.mercadopago.com/v1/payments/5550006", () =>
        HttpResponse.json(
          {
            id: 5550006,
            status: "approved",
            external_reference: "story_nodown_1",
          },
          { status: 200 }
        )
      ),
      http.post("https://api.resend.com/emails", async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        sentEmails.push(body);
        return HttpResponse.json({ id: "email_nodown_1" }, { status: 200 });
      })
    );

    const originalPaidAt = new Date("2026-11-10T10:00:00.000Z");
    prismaMock.payment.findUnique.mockResolvedValue({
      id: "pay_stale_ess",
      storyId: "story_nodown_1",
      kind: "PURCHASE",
      fromPlanId: null,
      planId: "essencial",
      amountCents: 1990,
      mpPaymentId: "5550006",
      status: "PENDING",
      deliveryEmailSentAt: null,
      story: {
        id: "story_nodown_1",
        shortCode: "ndwn1234",
        status: "PAID",
        planId: "completo",
        paidAt: originalPaidAt,
        editUntil: null,
        creatorEmail: "ana@example.com",
        recipientNames: ["Ana", "Lucas"],
      },
    });
    prismaMock.payment.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.story.update.mockResolvedValue({ id: "story_nodown_1" });
    prismaMock.accessToken.create.mockResolvedValue({ id: "tok_nodown_1" });

    const res = await POST(buildSignedWebhookRequest({ dataId: "5550006" }));
    expect(res.status).toBe(200);

    // Must keep planId: "completo" and editUntil: null (never downgraded to essencial / +30 days)
    expect(prismaMock.story.update).toHaveBeenCalledWith({
      where: { id: "story_nodown_1" },
      data: {
        status: "PAID",
        planId: "completo",
        paidAt: originalPaidAt,
        editUntil: null,
      },
    });
    expect(sentEmails).toHaveLength(1);
  });
});
