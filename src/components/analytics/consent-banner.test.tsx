import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { saveConsentActionMock } = vi.hoisted(() => ({
  saveConsentActionMock: vi.fn(),
}));

vi.mock("@/actions/consent", () => ({
  saveConsentAction: saveConsentActionMock,
}));

vi.mock("next/script", () => ({
  default: function MockNextScript({
    id,
    src,
    children,
  }: {
    id?: string;
    src?: string;
    children?: React.ReactNode;
  }) {
    return (
      <div
        data-testid={id ? `tracking-script-${id}` : "tracking-script"}
        data-src={src ?? ""}
      >
        {children}
      </div>
    );
  },
}));

import { ConsentBanner } from "./consent-banner";

describe("ConsentBanner", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders ZERO tracking scripts when initialConsent is null (Review Focus #1)", () => {
    render(
      <ConsentBanner
        initialConsent={null}
        posthogKey="phc_test_123"
        posthogHost="https://us.i.posthog.com"
        metaPixelId="1234567890"
        googleAdsId="AW-123456"
        googleAdsConversionLabel="abcLabel"
      />
    );

    expect(
      screen.getByRole("region", { name: /preferências de cookies/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /aceitar cookies/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /recusar/i })
    ).toBeInTheDocument();

    expect(
      screen.queryByTestId("tracking-script-meta-pixel")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("tracking-script-google-ads-gtag")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("tracking-script-posthog-init")
    ).not.toBeInTheDocument();
  });

  it("renders ZERO tracking scripts and hides banner when initialConsent is rejected", () => {
    render(
      <ConsentBanner
        initialConsent="rejected"
        posthogKey="phc_test_123"
        metaPixelId="1234567890"
        googleAdsId="AW-123456"
      />
    );

    expect(
      screen.queryByRole("region", { name: /preferências de cookies/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("tracking-script-meta-pixel")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("tracking-script-google-ads-gtag")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("tracking-script-posthog-init")
    ).not.toBeInTheDocument();
  });

  it("enables Meta Pixel, Google Ads, and PostHog scripts after clicking Aceitar cookies", async () => {
    const user = userEvent.setup();
    saveConsentActionMock.mockResolvedValue({
      status: "saved",
      consent: "accepted",
    });

    render(
      <ConsentBanner
        initialConsent={null}
        posthogKey="phc_test_123"
        posthogHost="https://us.i.posthog.com"
        metaPixelId="1234567890"
        googleAdsId="AW-123456"
        googleAdsConversionLabel="abcLabel"
      />
    );

    await user.click(screen.getByRole("button", { name: /aceitar cookies/i }));

    await waitFor(() => {
      expect(saveConsentActionMock).toHaveBeenCalledTimes(1);
    });

    expect(
      screen.queryByRole("region", { name: /preferências de cookies/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId("tracking-script-meta-pixel")
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("tracking-script-google-ads-gtag")
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("tracking-script-posthog-init")
    ).toBeInTheDocument();
  });

  it("hides banner and keeps ZERO scripts after clicking Recusar", async () => {
    const user = userEvent.setup();
    saveConsentActionMock.mockResolvedValue({
      status: "saved",
      consent: "rejected",
    });

    render(
      <ConsentBanner
        initialConsent={null}
        posthogKey="phc_test_123"
        metaPixelId="1234567890"
        googleAdsId="AW-123456"
      />
    );

    await user.click(screen.getByRole("button", { name: /recusar/i }));

    await waitFor(() => {
      expect(saveConsentActionMock).toHaveBeenCalledTimes(1);
    });

    expect(
      screen.queryByRole("region", { name: /preferências de cookies/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("tracking-script-meta-pixel")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("tracking-script-google-ads-gtag")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("tracking-script-posthog-init")
    ).not.toBeInTheDocument();
  });
});
