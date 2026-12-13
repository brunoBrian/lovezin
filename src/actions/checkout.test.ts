import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DRAFT_SESSION_COOKIE, signDraftToken } from "@/lib/session";
import { mswServer } from "@/test/msw/server";

const { cookieStore, prismaMock } = vi.hoisted(() => {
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
    story: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    payment: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    accessToken: {
      create: vi.fn(),
    },
  };

  return { cookieStore, prismaMock };
});

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => cookieStore),
}));

vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: prismaMock,
}));

import {
  checkPaymentStatusAction,
  createCheckoutPixAction,
  type CheckoutState,
} from "./checkout";

const INITIAL_STATE: CheckoutState = { status: "idle" };

describe("createCheckoutPixAction", () => {
  const originalEnv = {
    SESSION_SECRET: process.env.SESSION_SECRET,
    MERCADO_PAGO_ACCESS_TOKEN: process.env.MERCADO_PAGO_ACCESS_TOKEN,
    APP_URL: process.env.APP_URL,
  };

  beforeEach(() => {
    process.env.SESSION_SECRET = "test-session-secret-32-bytes-minimum!!";
    process.env.MERCADO_PAGO_ACCESS_TOKEN = "APP_USR-test-token-123";
    process.env.APP_URL = "https://recordarme.com.br";
    cookieStore.reset();
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env.SESSION_SECRET = originalEnv.SESSION_SECRET;
    process.env.MERCADO_PAGO_ACCESS_TOKEN =
      originalEnv.MERCADO_PAGO_ACCESS_TOKEN;
    process.env.APP_URL = originalEnv.APP_URL;
  });

  it("rejects Essencial checkout when draft has 14 photos, returning structured excess without calling Mercado Pago (Review Focus #2)", async () => {
    let mpCalled = false;
    mswServer.use(
      http.post("https://api.mercadopago.com/v1/payments", () => {
        mpCalled = true;
        return HttpResponse.json({ id: 999 }, { status: 201 });
      })
    );

    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_excess_1"));
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_excess_1",
      shortCode: "excs1234",
      occasionId: "casal",
      themeId: "classico",
      status: "DRAFT",
      planId: null,
      editUntil: null,
      paidAt: null,
      musicUrl: null,
      creatorEmail: "ana@example.com",
      recipientNames: ["Ana", "Lucas"],
      moments: [{ kind: "STANDARD" }, { kind: "STANDARD" }],
      media: Array.from({ length: 14 }, () => ({ kind: "PHOTO" })),
      payments: [],
    });

    const formData = new FormData();
    formData.set("storyId", "story_excess_1");
    formData.set("planId", "essencial");
    formData.set("email", "ana@example.com");

    const result = await createCheckoutPixAction(INITIAL_STATE, formData);

    expect(mpCalled).toBe(false);
    expect(prismaMock.payment.create).not.toHaveBeenCalled();
    expect(result.status).toBe("excess");
    if (result.status === "excess") {
      expect(result.planId).toBe("essencial");
      expect(result.excess).toEqual([
        {
          kind: "PHOTOS",
          current: 14,
          limit: 10,
          requiredPlan: "completo",
        },
      ]);
    }
  });

  it("conta só fotos visíveis no limite do plano: ignora foto de momento não salvo e fotos de reação", async () => {
    mswServer.use(
      http.post("https://api.mercadopago.com/v1/payments", () =>
        HttpResponse.json(
          {
            id: 555,
            status: "pending",
            date_of_expiration: "2026-12-07T19:00:00.000Z",
            point_of_interaction: {
              transaction_data: { qr_code: "pix", qr_code_base64: "iVBORw0KGgo=" },
            },
          },
          { status: 201 }
        )
      )
    );
    prismaMock.payment.create.mockResolvedValue({ id: "pay_vis_1", mpPaymentId: "555" });

    const story = (media: Array<Record<string, unknown>>) => ({
      id: "story_vis_1",
      shortCode: "vis12345",
      occasionId: "casal",
      themeId: "classico",
      status: "DRAFT",
      planId: null,
      editUntil: null,
      paidAt: null,
      musicUrl: null,
      creatorEmail: "ana@example.com",
      recipientNames: ["Ana", "Lucas"],
      moments: [{ kind: "STANDARD" }],
      media,
      payments: [],
    });
    const gallery = Array.from({ length: 15 }, () => ({
      kind: "PHOTO",
      role: "GALLERY",
      momentId: null,
    }));
    const formData = new FormData();
    formData.set("storyId", "story_vis_1");
    formData.set("planId", "essencial");
    formData.set("email", "ana@example.com");
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_vis_1"));

    // 15 na galeria + 1 foto de momento nunca salvo + 2 de reação: cabe no Essencial (15).
    prismaMock.story.findUnique.mockResolvedValue(
      story([
        ...gallery,
        { kind: "PHOTO", role: "MOMENT", momentId: null },
        { kind: "PHOTO", role: "REACTION", momentId: null },
        { kind: "PHOTO", role: "REACTION", momentId: null },
      ])
    );
    const fits = await createCheckoutPixAction(INITIAL_STATE, formData);
    expect(fits.status).not.toBe("excess");

    // Controle: uma foto a mais em um momento salvo passa do limite.
    prismaMock.story.findUnique.mockResolvedValue(
      story([...gallery, { kind: "PHOTO", role: "MOMENT", momentId: "m1" }])
    );
    const over = await createCheckoutPixAction(INITIAL_STATE, formData);
    expect(over.status).toBe("excess");
    if (over.status === "excess") {
      expect(over.excess).toEqual([
        expect.objectContaining({ kind: "PHOTOS", current: 16, limit: 15 }),
      ]);
    }
  });

  it("creates initial Completo Pix payment with transaction_amount 34.90 (never 0.01) and persists Payment(PURCHASE, 3490)", async () => {
    const mpBodies: Array<Record<string, unknown>> = [];
    const expiresIso = "2026-12-07T19:00:00.000Z";

    mswServer.use(
      http.post("https://api.mercadopago.com/v1/payments", async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        mpBodies.push(body);
        return HttpResponse.json(
          {
            id: 123456789,
            status: "pending",
            date_of_expiration: expiresIso,
            point_of_interaction: {
              transaction_data: {
                qr_code: "00020126580014br.gov.bcb.pix0136copy-paste-completo",
                qr_code_base64: "iVBORw0KGgoAAAANSUhEUgAAAAE=",
              },
            },
          },
          { status: 201 }
        );
      })
    );

    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_comp_1"));
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_comp_1",
      shortCode: "comp1234",
      occasionId: "casal",
      themeId: "cinema",
      status: "DRAFT",
      planId: null,
      editUntil: null,
      paidAt: null,
      musicUrl: "https://open.spotify.com/track/123",
      creatorEmail: null,
      recipientNames: ["Ana", "Lucas"],
      moments: Array.from({ length: 6 }, () => ({ kind: "STANDARD" })),
      media: Array.from({ length: 14 }, () => ({ kind: "PHOTO" })),
      payments: [],
    });
    prismaMock.story.update.mockResolvedValue({ id: "story_comp_1" });
    prismaMock.payment.create.mockResolvedValue({
      id: "pay_comp_1",
      mpPaymentId: "123456789",
    });

    const formData = new FormData();
    formData.set("storyId", "story_comp_1");
    formData.set("planId", "completo");
    formData.set("email", "Ana@Example.com");

    const result = await createCheckoutPixAction(INITIAL_STATE, formData);

    expect(mpBodies).toHaveLength(1);
    expect(mpBodies[0]!.transaction_amount).toBe(34.9);
    expect(mpBodies[0]!.payment_method_id).toBe("pix");
    expect(mpBodies[0]!.external_reference).toBe("story_comp_1");

    expect(prismaMock.payment.create).toHaveBeenCalledTimes(1);
    const createData = prismaMock.payment.create.mock.calls[0]![0].data;
    expect(createData.storyId).toBe("story_comp_1");
    expect(createData.kind).toBe("PURCHASE");
    expect(createData.fromPlanId).toBeNull();
    expect(createData.planId).toBe("completo");
    expect(createData.amountCents).toBe(3490);
    expect(createData.mpPaymentId).toBe("123456789");
    expect(createData.status).toBe("PENDING");

    expect(result.status).toBe("created");
    if (result.status === "created") {
      expect(result.paymentId).toBe("pay_comp_1");
      expect(result.kind).toBe("PURCHASE");
      expect(result.amountCents).toBe(3490);
      expect(result.pixCopyPaste).toContain("copy-paste-completo");
    }
  });

  it("creates UPGRADE Pix payment from Essencial to Completo with transaction_amount 15.00 and Payment(UPGRADE, fromPlanId: essencial, planId: completo)", async () => {
    const mpBodies: Array<Record<string, unknown>> = [];
    const expiresIso = "2026-12-07T19:30:00.000Z";

    mswServer.use(
      http.post("https://api.mercadopago.com/v1/payments", async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        mpBodies.push(body);
        return HttpResponse.json(
          {
            id: 987654321,
            status: "pending",
            date_of_expiration: expiresIso,
            point_of_interaction: {
              transaction_data: {
                qr_code: "00020126580014br.gov.bcb.pix0136copy-paste-upgrade",
                qr_code_base64: "iVBORw0KGgoAAAANSUhEUgAAAAE=",
              },
            },
          },
          { status: 201 }
        );
      })
    );

    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_paid_ess"));
    // Even if editUntil has expired on Essencial, upgrading to Completo must be allowed
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_paid_ess",
      shortCode: "essp1234",
      occasionId: "casal",
      themeId: "classico",
      status: "PAID",
      planId: "essencial",
      editUntil: new Date("2020-01-01T00:00:00.000Z"),
      paidAt: new Date("2019-12-01T00:00:00.000Z"),
      musicUrl: null,
      creatorEmail: "ana@example.com",
      recipientNames: ["Ana", "Lucas"],
      moments: [{ kind: "STANDARD" }],
      media: [{ kind: "PHOTO" }],
      payments: [{ planId: "essencial" }],
    });
    prismaMock.payment.create.mockResolvedValue({
      id: "pay_upg_1",
      mpPaymentId: "987654321",
    });

    const formData = new FormData();
    formData.set("storyId", "story_paid_ess");
    formData.set("planId", "completo");

    const result = await createCheckoutPixAction(INITIAL_STATE, formData);

    expect(mpBodies).toHaveLength(1);
    expect(mpBodies[0]!.transaction_amount).toBe(15);

    expect(prismaMock.payment.create).toHaveBeenCalledTimes(1);
    const createData = prismaMock.payment.create.mock.calls[0]![0].data;
    expect(createData.kind).toBe("UPGRADE");
    expect(createData.fromPlanId).toBe("essencial");
    expect(createData.planId).toBe("completo");
    expect(createData.amountCents).toBe(1500);
    expect(createData.mpPaymentId).toBe("987654321");

    expect(result.status).toBe("created");
    if (result.status === "created") {
      expect(result.kind).toBe("UPGRADE");
      expect(result.fromPlanId).toBe("essencial");
      expect(result.planId).toBe("completo");
      expect(result.amountCents).toBe(1500);
    }
  });

  it("checkPaymentStatusAction rejects missing or mismatched session without calling Mercado Pago", async () => {
    let mpCalled = false;
    mswServer.use(
      http.get("https://api.mercadopago.com/v1/payments/:id", () => {
        mpCalled = true;
        return HttpResponse.json({ id: 111, status: "approved" }, { status: 200 });
      })
    );

    // 1. Missing session cookie
    await expect(checkPaymentStatusAction("pay_other_1")).rejects.toThrow(
      "UNAUTHORIZED"
    );
    expect(prismaMock.payment.findUnique).not.toHaveBeenCalled();
    expect(mpCalled).toBe(false);

    // 2. Session belongs to a different story than payment.storyId
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_attacker"));
    prismaMock.payment.findUnique.mockResolvedValue({
      id: "pay_victim_1",
      storyId: "story_victim",
      mpPaymentId: "111",
      status: "PENDING",
      deliveryEmailSentAt: null,
    });

    await expect(checkPaymentStatusAction("pay_victim_1")).rejects.toThrow(
      "UNAUTHORIZED"
    );
    expect(mpCalled).toBe(false);
  });
});
