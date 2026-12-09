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
      findMany: vi.fn(),
      update: vi.fn(),
    },
    accessToken: {
      create: vi.fn(),
      findUnique: vi.fn(),
    },
  };

  return { cookieStore, prismaMock };
});

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => cookieStore),
}));

vi.mock("@/lib/db", () => ({
  prisma: prismaMock,
}));

import {
  resendEditLinkAction,
  sendResumeLinkAction,
  type MagicLinkFormState,
} from "./magic-link";

const INITIAL_STATE: MagicLinkFormState = { status: "idle", message: "" };

describe("magic-link server actions", () => {
  const originalEnv = {
    SESSION_SECRET: process.env.SESSION_SECRET,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL,
    APP_URL: process.env.APP_URL,
  };

  beforeEach(() => {
    process.env.SESSION_SECRET = "test-session-secret-32-bytes-minimum!!";
    process.env.RESEND_API_KEY = "re_test_123456789";
    process.env.RESEND_FROM_EMAIL = "Recordarme <oi@recordarme.com.br>";
    process.env.APP_URL = "https://recordarme.com.br";
    cookieStore.reset();
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env.SESSION_SECRET = originalEnv.SESSION_SECRET;
    process.env.RESEND_API_KEY = originalEnv.RESEND_API_KEY;
    process.env.RESEND_FROM_EMAIL = originalEnv.RESEND_FROM_EMAIL;
    process.env.APP_URL = originalEnv.APP_URL;
  });

  it("sendResumeLinkAction saves creatorEmail, creates a 30-day RESUME token, and sends email via Resend", async () => {
    const sentPayloads: Array<Record<string, unknown>> = [];
    mswServer.use(
      http.post("https://api.resend.com/emails", async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        sentPayloads.push(body);
        return HttpResponse.json({ id: "email_resume_1" }, { status: 200 });
      })
    );

    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_draft_1"));
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_draft_1",
      shortCode: "drft1234",
      occasionId: "casal",
      themeId: "classico",
      status: "DRAFT",
      planId: null,
      editUntil: null,
    });
    prismaMock.story.update.mockResolvedValue({ id: "story_draft_1" });
    prismaMock.accessToken.create.mockResolvedValue({ id: "tok_resume_1" });

    const formData = new FormData();
    formData.set("storyId", "story_draft_1");
    formData.set("email", "  Ana@Example.com ");

    const beforeCall = Date.now();
    const state = await sendResumeLinkAction(INITIAL_STATE, formData);

    expect(state.status).toBe("success");
    expect(prismaMock.story.update).toHaveBeenCalledWith({
      where: { id: "story_draft_1" },
      data: { creatorEmail: "ana@example.com" },
    });

    expect(prismaMock.accessToken.create).toHaveBeenCalledTimes(1);
    const tokenCreateArg = prismaMock.accessToken.create.mock.calls[0]![0];
    expect(tokenCreateArg.data.storyId).toBe("story_draft_1");
    expect(tokenCreateArg.data.email).toBe("ana@example.com");
    expect(tokenCreateArg.data.purpose).toBe("RESUME");
    const ttlMs = tokenCreateArg.data.expiresAt.getTime() - beforeCall;
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    expect(ttlMs).toBeGreaterThanOrEqual(thirtyDaysMs - 5_000);
    expect(ttlMs).toBeLessThanOrEqual(thirtyDaysMs + 5_000);

    expect(sentPayloads).toHaveLength(1);
    expect(sentPayloads[0]!.to).toEqual(["ana@example.com"]);
    expect(String(sentPayloads[0]!.html)).toMatch(
      /https:\/\/recordarme\.com\.br\/editar\?token=[^"&]+(?:&amp;|&)purpose=RESUME/
    );
  });

  it("resendEditLinkAction returns the exact same neutral message for existing and non-existing emails (Review Focus #3)", async () => {
    const sentPayloads: Array<Record<string, unknown>> = [];
    mswServer.use(
      http.post("https://api.resend.com/emails", async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        sentPayloads.push(body);
        return HttpResponse.json({ id: "email_edit_1" }, { status: 200 });
      })
    );

    // Case 1: existing email with 1 editable PAID story
    prismaMock.story.findMany.mockResolvedValueOnce([
      {
        id: "story_paid_1",
        shortCode: "paid1111",
        recipientNames: ["Ana", "Lucas"],
        editUntil: null,
      },
    ]);
    prismaMock.accessToken.create.mockResolvedValueOnce({ id: "tok_edit_1" });

    const existingForm = new FormData();
    existingForm.set("email", "existente@example.com");
    const existingResult = await resendEditLinkAction(INITIAL_STATE, existingForm);

    // Case 2: non-existing email (0 stories)
    prismaMock.story.findMany.mockResolvedValueOnce([]);

    const missingForm = new FormData();
    missingForm.set("email", "inexistente@example.com");
    const missingResult = await resendEditLinkAction(INITIAL_STATE, missingForm);

    expect(existingResult.status).toBe("success");
    expect(missingResult.status).toBe("success");
    expect(existingResult.message).toBe(missingResult.message);
    expect(existingResult.message.length).toBeGreaterThan(10);

    // Email was only actually sent for the existing story
    expect(sentPayloads).toHaveLength(1);
    expect(sentPayloads[0]!.to).toEqual(["existente@example.com"]);
    expect(String(sentPayloads[0]!.html)).toMatch(
      /https:\/\/recordarme\.com\.br\/editar\?token=[^"&]+(?:&amp;|&)purpose=EDIT/
    );
  });

  it("handles Resend 500 errors gracefully without throwing or leaking email existence", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mswServer.use(
      http.post("https://api.resend.com/emails", () =>
        HttpResponse.json(
          { statusCode: 500, name: "application_error", message: "Resend down" },
          { status: 500 }
        )
      )
    );

    // sendResumeLinkAction returns error state instead of throwing
    cookieStore.map.set(DRAFT_SESSION_COOKIE, signDraftToken("story_draft_1"));
    prismaMock.story.findUnique.mockResolvedValue({
      id: "story_draft_1",
      shortCode: "drft1234",
      occasionId: "casal",
      themeId: "classico",
      status: "DRAFT",
      planId: null,
      editUntil: null,
    });
    prismaMock.story.update.mockResolvedValue({ id: "story_draft_1" });
    prismaMock.accessToken.create.mockResolvedValue({ id: "tok_resume_err" });

    const resumeForm = new FormData();
    resumeForm.set("storyId", "story_draft_1");
    resumeForm.set("email", "ana@example.com");

    const resumeState = await sendResumeLinkAction(INITIAL_STATE, resumeForm);
    expect(resumeState.status).toBe("error");
    expect(resumeState.message.length).toBeGreaterThan(0);

    // resendEditLinkAction still returns the exact neutral success message on Resend 500
    prismaMock.story.findMany.mockResolvedValueOnce([
      {
        id: "story_paid_1",
        shortCode: "paid1111",
        recipientNames: ["Ana", "Lucas"],
        editUntil: null,
      },
    ]);
    prismaMock.accessToken.create.mockResolvedValueOnce({ id: "tok_edit_err" });

    const editForm = new FormData();
    editForm.set("email", "existente@example.com");
    const editState = await resendEditLinkAction(INITIAL_STATE, editForm);

    prismaMock.story.findMany.mockResolvedValueOnce([]);
    const missingForm = new FormData();
    missingForm.set("email", "inexistente@example.com");
    const missingState = await resendEditLinkAction(INITIAL_STATE, missingForm);

    expect(editState).toEqual(missingState);
    expect(editState.status).toBe("success");
    expect(errorSpy).toHaveBeenCalled();

    errorSpy.mockRestore();
  });
});
