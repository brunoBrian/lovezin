import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    story: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock("@/lib/db", () => ({
  prisma: prismaMock,
}));

import { GET } from "./route";

describe("GET /q/[code]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 302 redirect to /h/[code] when story status is PAID", async () => {
    prismaMock.story.findUnique.mockResolvedValue({
      shortCode: "ab12cd34",
      status: "PAID",
    });

    const request = new Request("https://recordarme.com.br/q/ab12cd34");
    const response = await GET(request, {
      params: Promise.resolve({ code: "ab12cd34" }),
    });

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://recordarme.com.br/h/ab12cd34"
    );
  });

  it("returns 404 when story status is DRAFT", async () => {
    prismaMock.story.findUnique.mockResolvedValue({
      shortCode: "draft123",
      status: "DRAFT",
    });

    const request = new Request("https://recordarme.com.br/q/draft123");
    const response = await GET(request, {
      params: Promise.resolve({ code: "draft123" }),
    });

    expect(response.status).toBe(404);
    expect(response.headers.get("location")).toBeNull();
  });

  it("returns 404 when story status is AWAITING_PAYMENT", async () => {
    prismaMock.story.findUnique.mockResolvedValue({
      shortCode: "pend1234",
      status: "AWAITING_PAYMENT",
    });

    const request = new Request("https://recordarme.com.br/q/pend1234");
    const response = await GET(request, {
      params: Promise.resolve({ code: "pend1234" }),
    });

    expect(response.status).toBe(404);
  });

  it("returns 404 when story does not exist", async () => {
    prismaMock.story.findUnique.mockResolvedValue(null);

    const request = new Request("https://recordarme.com.br/q/missing0");
    const response = await GET(request, {
      params: Promise.resolve({ code: "missing0" }),
    });

    expect(response.status).toBe(404);
  });
});
