import { render } from "@react-email/components";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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
  const previousAppUrl = process.env.APP_URL;
  beforeEach(() => {
    process.env.APP_URL = "https://recordarme.com.br/";
  });
  afterEach(() => {
    process.env.APP_URL = previousAppUrl;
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
