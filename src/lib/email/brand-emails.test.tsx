import { render } from "@react-email/components";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeliveryEmail } from "./delivery-email";
import { ExpiredPixEmail } from "./expired-pix-email";
import { MagicLinkEmail } from "./magic-link-email";
import { OpenedEmail } from "./opened-email";
import { ReactionEmail } from "./reaction-email";
import { ScheduledOpenEmail } from "./scheduled-open-email";

const BANNED_COLORS = [
  "#FAF6F1",
  "#1C1917",
  "#B45309",
  "#E7E5E4",
  "#78716C",
  "#57534E",
  "#44403C",
  "#D6D3D1",
  "#292524",
];

const EMAILS: Array<[string, ReactElement]> = [
  [
    "delivery",
    <DeliveryEmail
      key="delivery"
      storyUrl="https://recordarme.com.br/q/abc"
      editUrl="https://recordarme.com.br/editar?token=t"
      planName="Completo"
    />,
  ],
  ["expired pix", <ExpiredPixEmail key="pix" resumeUrl="https://recordarme.com.br/r" />],
  ["magic link", <MagicLinkEmail key="magic" purpose="EDIT" url="https://recordarme.com.br/m" />],
  ["opened", <OpenedEmail key="opened" storyUrl="https://recordarme.com.br/h/abc" />],
  [
    "reaction",
    <ReactionEmail
      key="reaction"
      editUrl="https://recordarme.com.br/editar/1"
      kind="TEXT"
      textPreview="Amei!"
    />,
  ],
  ["scheduled open", <ScheduledOpenEmail key="scheduled" url="https://recordarme.com.br/h/abc" />],
];

describe("emails carry the brand", () => {
  beforeEach(() => {
    vi.stubEnv("APP_URL", "https://recordarme.com.br/");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("points the seal at the public site when APP_URL is missing", async () => {
    vi.stubEnv("APP_URL", "");
    const html = await render(<ScheduledOpenEmail url="https://recordarme.com.br/h/abc" />);
    expect(html).toContain('src="https://recordarme.com.br/apple-icon"');
  });

  it.each(EMAILS)("%s email uses the seal and the brand colors", async (_name, email) => {
    const html = (await render(email)).toUpperCase();
    expect(html).toContain("HTTPS://RECORDARME.COM.BR/APPLE-ICON");
    expect(html).toContain("#8B2635");
    expect(html).toContain("#1F2430");
    for (const color of BANNED_COLORS) {
      expect(html, `cor antiga ${color}`).not.toContain(color);
    }
  });

  it("delivery email for a purchase says the letter is sealed", async () => {
    const html = await render(
      <DeliveryEmail
        storyUrl="https://recordarme.com.br/q/abc"
        editUrl="https://recordarme.com.br/editar?token=t"
        planName="Completo"
      />
    );
    expect(html).toContain("Carta lacrada! Sua história está no ar.");
  });
});
