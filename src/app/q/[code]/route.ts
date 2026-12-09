import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

/**
 * Permanent QR code redirect route (`/q/[code]`).
 * Redirects with 302 to `/h/[code]` only when the story is `PAID`.
 * Returns 404 for drafts, pending payments, or non-existent codes.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> }
): Promise<Response> {
  const { code } = await context.params;
  const trimmedCode = code?.trim();

  if (!trimmedCode) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const story = await prisma.story.findUnique({
    where: { shortCode: trimmedCode },
    select: { shortCode: true, status: true },
  });

  if (!story || story.status !== "PAID") {
    return new NextResponse("Not Found", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const destination = new URL(
    `/h/${encodeURIComponent(story.shortCode)}`,
    request.url
  );

  return NextResponse.redirect(destination, { status: 302 });
}
