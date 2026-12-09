import { NextRequest, NextResponse } from "next/server";
import { verifyMagicToken, type MagicTokenPurpose } from "@/lib/magic-token";
import {
  DRAFT_SESSION_COOKIE,
  getDraftSessionCookieOptions,
  signDraftToken,
} from "@/lib/session";

function parsePurpose(raw: string | null): MagicTokenPurpose | null {
  if (raw === "EDIT" || raw === "RESUME") {
    return raw;
  }
  return null;
}

/**
 * Validates a magic link (`EDIT` or `RESUME`), sets the signed `httpOnly`
 * `DRAFT_SESSION_COOKIE`, and redirects to `/editar/[storyId]`.
 * Invalid or expired links redirect to a friendly recovery page.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const token = request.nextUrl.searchParams.get("token")?.trim() ?? "";
  const requestedPurpose = parsePurpose(
    request.nextUrl.searchParams.get("purpose")
  );

  if (!token) {
    return NextResponse.redirect(
      new URL("/editar/link-invalido", request.url)
    );
  }

  let verified: { storyId: string; email: string } | null = null;

  if (requestedPurpose) {
    verified = await verifyMagicToken(token, requestedPurpose);
  } else {
    verified =
      (await verifyMagicToken(token, "EDIT")) ??
      (await verifyMagicToken(token, "RESUME"));
  }

  if (!verified) {
    return NextResponse.redirect(
      new URL("/editar/link-invalido", request.url)
    );
  }

  const response = NextResponse.redirect(
    new URL(`/editar/${verified.storyId}`, request.url)
  );

  response.cookies.set(
    DRAFT_SESSION_COOKIE,
    signDraftToken(verified.storyId),
    getDraftSessionCookieOptions()
  );

  return response;
}
