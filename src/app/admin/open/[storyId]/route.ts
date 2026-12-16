import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { prisma } from "@/lib/db";
import {
  DRAFT_SESSION_COOKIE,
  getDraftSessionCookieOptions,
  signDraftToken,
} from "@/lib/session";

/**
 * Admin-only shortcut that sets the signed draft/edit session cookie for any
 * story (DRAFT, AWAITING_PAYMENT, or PAID — even without creatorEmail) and
 * redirects straight to `/editar/[storyId]`.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ storyId: string }> }
): Promise<NextResponse> {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  const { storyId } = await context.params;
  const story = await prisma.story.findUnique({
    where: { id: storyId },
    select: { id: true },
  });

  if (!story) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  const response = NextResponse.redirect(
    new URL(`/editar/${story.id}`, request.url)
  );
  response.cookies.set(
    DRAFT_SESSION_COOKIE,
    signDraftToken(story.id),
    getDraftSessionCookieOptions()
  );

  return response;
}
