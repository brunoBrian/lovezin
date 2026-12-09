import "server-only";
import { revalidateTag } from "next/cache";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { DRAFT_SESSION_COOKIE, verifyDraftToken } from "@/lib/session";

export type ActionErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "PLAN_LIMIT_EXCEEDED"
  | "EDIT_WINDOW_EXPIRED"
  | "INTERNAL_ERROR";

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: ActionErrorCode; error: string };

export interface AuthorizedStory {
  id: string;
  shortCode: string;
  occasionId: string;
  themeId: string;
  status: "DRAFT" | "AWAITING_PAYMENT" | "PAID";
  planId: string | null;
  editUntil: Date | null;
}

export type AuthorizeResult =
  | { ok: true; story: AuthorizedStory }
  | { ok: false; code: ActionErrorCode; error: string };

/**
 * Authorizes a mutation on `storyId` using the signed `DRAFT_SESSION_COOKIE`,
 * loads the story, and enforces `editUntil` when the story is `PAID`.
 */
export async function authorizeStoryMutation(
  storyId: string
): Promise<AuthorizeResult> {
  if (!storyId || storyId.trim().length === 0) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Identificador de história inválido.",
    };
  }

  const store = await cookies();
  const token = store.get(DRAFT_SESSION_COOKIE)?.value;
  const sessionStoryId = token ? verifyDraftToken(token) : null;

  if (!sessionStoryId || sessionStoryId !== storyId) {
    return {
      ok: false,
      code: "UNAUTHORIZED",
      error: "Sessão inválida ou sem permissão para editar esta história.",
    };
  }

  const story = await prisma.story.findUnique({
    where: { id: storyId },
    select: {
      id: true,
      shortCode: true,
      occasionId: true,
      themeId: true,
      status: true,
      planId: true,
      editUntil: true,
    },
  });

  if (!story) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "História não encontrada.",
    };
  }

  if (
    story.status === "PAID" &&
    story.editUntil !== null &&
    story.editUntil.getTime() <= Date.now()
  ) {
    return {
      ok: false,
      code: "EDIT_WINDOW_EXPIRED",
      error: "O prazo de edição desta história já encerrou.",
    };
  }

  return { ok: true, story };
}

/**
 * Revalidates the cached public story page when a PAID story is mutated.
 */
export function revalidateStoryIfPaid(story: {
  status: string;
  shortCode: string;
}): void {
  if (story.status === "PAID") {
    revalidateTag(`story:${story.shortCode}`, { expire: 0 });
  }
}
