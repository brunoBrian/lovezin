import { describe, it, expect } from "vitest";
import { http, HttpResponse } from "msw";
import { mswServer } from "./msw/server";

describe("test harness", () => {
  it("intercepts outbound HTTP requests with MSW", async () => {
    mswServer.use(
      http.get("https://api.example.test/ping", () =>
        HttpResponse.json({ pong: true })
      )
    );
    const res = await fetch("https://api.example.test/ping");
    expect(await res.json()).toEqual({ pong: true });
  });
});
