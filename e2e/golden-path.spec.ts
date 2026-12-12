import { createHash, createHmac, randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

function signMercadoPagoWebhook(params: {
  dataId: string;
  requestId: string;
  secret: string;
}): string {
  const ts = Math.floor(Date.now() / 1000).toString();
  const manifest = `id:${params.dataId.toLowerCase()};request-id:${params.requestId};ts:${ts};`;
  const v1 = createHmac("sha256", params.secret)
    .update(manifest)
    .digest("hex");
  return `ts=${ts},v1=${v1}`;
}

/**
 * Golden path E2E:
 * 1. Create a draft at `/criar/casal`
 * 2. Fill recipient names & dedication, add 2 moments, choose a theme
 * 3. Start Pix checkout for the Completo plan
 * 4. Simulate signed Mercado Pago `approved` webhook against the newly created Payment
 * 5. Visit `/q/[code]` and verify redirect to `/h/[code]` with visible content
 * 6. Open `EDIT` magic link (`/editar?token=...&purpose=EDIT`), update moment title
 * 7. Reload `/h/[code]` and verify updated title is visible
 */
test("golden path: create -> checkout -> webhook -> QR redirect -> post-purchase edit", async ({
  page,
  request,
}) => {
  const webhookSecret =
    process.env.MERCADO_PAGO_WEBHOOK_SECRET ?? "test-webhook-secret";
  const payerEmail = `e2e-${Date.now()}@recordarme.test`;

  // 1. Open creator for `casal`
  await page.goto("/criar/casal");
  await expect(
    page.getByRole("heading", { name: /para quem é essa história/i })
  ).toBeVisible();

  await page.getByRole("button", { name: /ver todos os campos/i }).click();

  await page.getByLabel("Nome 1").fill("Ana");
  await page.getByLabel("Nome 2").fill("Lucas");
  const dedicationInput = page.getByRole("textbox", { name: /dedicatória/i });
  await dedicationInput.fill("Cada dia com você é único.");
  await dedicationInput.blur();

  // Live preview reflects recipient names
  await expect(page.getByText("Ana & Lucas")).toBeVisible();

  // 2. Add 2 moments
  await page.getByRole("button", { name: /continuar para momentos/i }).click();

  await page.getByLabel(/título do momento/i).fill("Nosso primeiro café");
  await page
    .getByLabel(/conte esse momento/i)
    .fill("Chovia lá fora e conversamos por horas.");
  await page.getByRole("button", { name: /adicionar momento/i }).click();
  await expect(page.getByLabel("Título", { exact: true }).first()).toHaveValue(
    "Nosso primeiro café"
  );

  await page.getByLabel(/título do momento/i).fill("Viagem para Ubatuba");
  await page
    .getByLabel(/conte esse momento/i)
    .fill("Baralho na varanda e muitas risadas.");
  await page.getByRole("button", { name: /adicionar momento/i }).click();
  await expect(page.getByLabel("Título", { exact: true }).nth(1)).toHaveValue(
    "Viagem para Ubatuba"
  );

  // 3. Choose theme ("Cinema") — Momentos tem 3 sub-etapas antes de Aparência
  await page.getByRole("button", { name: "Próximo: Galeria" }).click();
  await page.getByRole("button", { name: "Próximo: Carta final" }).click();
  await page.getByRole("button", { name: /continuar para aparência/i }).click();
  await page.getByRole("button", { name: /cinema/i }).click();

  // 4. Review & start Pix checkout for Completo
  await page.getByRole("button", { name: /ir para revisão/i }).click();
  await page.getByRole("radio", { name: /completo/i }).check();
  await page
    .getByLabel(/seu e-mail para receber o qr code/i)
    .fill(payerEmail);
  await page.getByRole("button", { name: /gerar pix/i }).click();

  await expect(page.getByText(/aguardando confirmação/i)).toBeVisible();

  // Steps 5–7 query the newly created Story & Payment in PostgreSQL when DATABASE_URL is configured
  if (!process.env.DATABASE_URL) {
    return;
  }

  const prisma = new PrismaClient();
  try {
    const story = await prisma.story.findFirst({
      where: { creatorEmail: payerEmail },
      orderBy: { createdAt: "desc" },
      include: {
        payments: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    expect(story).not.toBeNull();
    const payment = story!.payments[0];
    expect(payment).toBeDefined();

    // 5. Simulate signed Mercado Pago webhook `approved` for the newly created payment
    const requestId = `e2e-req-${Date.now()}`;
    const xSignature = signMercadoPagoWebhook({
      dataId: payment!.mpPaymentId,
      requestId,
      secret: webhookSecret,
    });

    const webhookRes = await request.post("/api/webhooks/mercadopago", {
      headers: {
        "x-signature": xSignature,
        "x-request-id": requestId,
      },
      data: {
        type: "payment",
        action: "payment.updated",
        data: { id: payment!.mpPaymentId },
      },
    });
    expect(webhookRes.ok()).toBe(true);

    // 6. Visit /q/[code] -> redirects to /h/[code] with visible content
    await page.goto(`/q/${story!.shortCode}`);
    await expect(page).toHaveURL(new RegExp(`/h/${story!.shortCode}$`));
    await expect(page.getByText("Ana & Lucas")).toBeVisible();
    await expect(page.getByText("Nosso primeiro café")).toBeVisible();

    // 7. Issue an EDIT magic token for this story, open `/editar?token=...&purpose=EDIT`, edit title, reload `/h/[code]`
    const rawEditToken = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(rawEditToken).digest("hex");
    await prisma.accessToken.create({
      data: {
        storyId: story!.id,
        email: payerEmail,
        tokenHash,
        purpose: "EDIT",
        expiresAt: new Date("2099-12-31T23:59:59.999Z"),
      },
    });

    await page.goto(
      `/editar?token=${encodeURIComponent(rawEditToken)}&purpose=EDIT`
    );
    await expect(
      page.getByRole("heading", { name: /editar sua história/i })
    ).toBeVisible();

    await page.getByRole("button", { name: /2\. momentos/i }).click();
    const firstMomentInput = page.getByLabel("Título", { exact: true }).first();
    await expect(firstMomentInput).toHaveValue("Nosso primeiro café");
    await firstMomentInput.fill("O café que mudou tudo");
    await firstMomentInput.blur();
    await expect(page.getByText("Alterações salvas")).toBeVisible();

    await page.goto(`/h/${story!.shortCode}`);
    await expect(page.getByText("O café que mudou tudo")).toBeVisible();
  } finally {
    await prisma.$disconnect();
  }
});
