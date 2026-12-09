import { NextRequest, NextResponse } from "next/server";
import {
  confirmApprovedPayment,
  verifyWebhookSignature,
} from "@/lib/payments/mercadopago";

interface MercadoPagoWebhookPayload {
  type?: string;
  topic?: string;
  action?: string;
  data?: {
    id?: string | number;
  };
}

/**
 * Mercado Pago webhook receiver.
 * Verifies `x-signature` HMAC-SHA256 and delegates payment confirmation to
 * `confirmApprovedPayment`, which is strictly idempotent under retries and
 * concurrent polling.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  let body: MercadoPagoWebhookPayload = {};
  try {
    body = (await request.json()) as MercadoPagoWebhookPayload;
  } catch {
    body = {};
  }

  const url = new URL(request.url);
  const queryDataId = url.searchParams.get("data.id");
  const bodyDataId =
    body.data?.id !== undefined && body.data?.id !== null
      ? String(body.data.id)
      : null;
  const dataId = queryDataId ?? bodyDataId;

  const isValidSignature = verifyWebhookSignature({
    xSignature: request.headers.get("x-signature"),
    xRequestId: request.headers.get("x-request-id"),
    dataId,
  });

  if (!isValidSignature) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const eventType = body.type ?? body.topic ?? url.searchParams.get("type");
  if (eventType && eventType !== "payment") {
    return NextResponse.json({ received: true }, { status: 200 });
  }

  if (!dataId) {
    return NextResponse.json({ received: true }, { status: 200 });
  }

  try {
    const result = await confirmApprovedPayment(dataId);
    return NextResponse.json(
      { received: true, status: result.status },
      { status: 200 }
    );
  } catch (error) {
    console.error("[webhook/mercadopago] error confirming payment:", error);
    return NextResponse.json(
      { error: "Failed to process webhook" },
      { status: 500 }
    );
  }
}
