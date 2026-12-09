"use client";

import Link from "next/link";
import Script from "next/script";
import { useActionState, useSyncExternalStore } from "react";
import { saveConsentAction, type ConsentActionState } from "@/actions/consent";
import type { ConsentStatus } from "@/lib/analytics/consent";

/** Routes where analytics / consent banner must NOT appear. */
const EXCLUDED_PATH_PREFIXES = ["/h/", "/exemplo/", "/q/"];

function usePathname() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("popstate", cb);
      return () => window.removeEventListener("popstate", cb);
    },
    () => window.location.pathname,
    () => "/"
  );
}

function isPresentationRoute(pathname: string) {
  return EXCLUDED_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export interface ConsentBannerProps {
  initialConsent: ConsentStatus | null;
  posthogKey?: string;
  posthogHost?: string;
  metaPixelId?: string;
  googleAdsId?: string;
  googleAdsConversionLabel?: string;
}

function TrackingScripts({
  posthogKey,
  posthogHost,
  metaPixelId,
  googleAdsId,
  googleAdsConversionLabel,
}: Omit<ConsentBannerProps, "initialConsent">) {
  const cleanPosthogKey = posthogKey?.trim();
  const cleanPosthogHost = (posthogHost?.trim() || "https://us.i.posthog.com").replace(
    /\/+$/,
    ""
  );
  const cleanMetaPixelId = metaPixelId?.trim();
  const cleanGoogleAdsId = googleAdsId?.trim();
  const cleanConversionLabel = googleAdsConversionLabel?.trim();

  const googleAdsSendTo =
    cleanGoogleAdsId && cleanConversionLabel
      ? `${cleanGoogleAdsId}/${cleanConversionLabel}`
      : "";

  return (
    <>
      {cleanMetaPixelId ? (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`
            window.fbq = window.fbq || function() {
              (window.fbq.q = window.fbq.q || []).push(arguments);
            };
            window.fbq.loaded = true;
            window.fbq.version = '2.0';
            window.fbq('init', ${JSON.stringify(cleanMetaPixelId)});
            window.fbq('track', 'PageView');
          `}
        </Script>
      ) : null}

      {cleanMetaPixelId ? (
        <Script
          id="meta-pixel-sdk"
          src="https://connect.facebook.net/en_US/fbevents.js"
          strategy="afterInteractive"
        />
      ) : null}

      {cleanGoogleAdsId ? (
        <>
          <Script
            id="google-ads-gtag"
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanGoogleAdsId)}`}
            strategy="afterInteractive"
          />
          <Script id="google-ads-init" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              window.gtag = window.gtag || function(){ window.dataLayer.push(arguments); };
              window.gtag('js', new Date());
              window.gtag('config', ${JSON.stringify(cleanGoogleAdsId)});
              ${
                googleAdsSendTo
                  ? `window.__recordarmeGoogleAdsSendTo = ${JSON.stringify(googleAdsSendTo)};`
                  : ""
              }
            `}
          </Script>
        </>
      ) : null}

      {cleanPosthogKey ? (
        <Script
          id="posthog-init"
          src={`${cleanPosthogHost}/static/array.js`}
          strategy="afterInteractive"
          onLoad={() => {
            const w = window as unknown as {
              posthog?: {
                init?: (key: string, opts: Record<string, unknown>) => void;
              };
            };
            w.posthog?.init?.(cleanPosthogKey, {
              api_host: cleanPosthogHost,
              person_profiles: "identified_only",
              capture_pageview: true,
            });
          }}
        />
      ) : null}
    </>
  );
}

export function ConsentBanner({
  initialConsent,
  posthogKey,
  posthogHost,
  metaPixelId,
  googleAdsId,
  googleAdsConversionLabel,
}: ConsentBannerProps) {
  const pathname = usePathname();

  const initialState: ConsentActionState = {
    status: "idle",
    consent: initialConsent,
  };

  const [state, dispatch, isPending] = useActionState<
    ConsentActionState,
    FormData
  >(saveConsentAction, initialState);

  if (isPresentationRoute(pathname)) {
    return null;
  }

  const consent =
    state.status === "saved" ? state.consent : initialConsent;

  return (
    <>
      {consent === "accepted" ? (
        <TrackingScripts
          posthogKey={posthogKey}
          posthogHost={posthogHost}
          metaPixelId={metaPixelId}
          googleAdsId={googleAdsId}
          googleAdsConversionLabel={googleAdsConversionLabel}
        />
      ) : null}

      {consent === null ? (
        <>
          <div className="h-24 sm:hidden" aria-hidden="true" />
          <section
            role="region"
            aria-label="Preferências de cookies"
            className="fixed inset-x-0 bottom-0 z-50 border-t border-neutral-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur-sm sm:bottom-4 sm:left-4 sm:right-auto sm:max-w-md sm:rounded-xl sm:border sm:px-5"
          >
            <div className="mx-auto flex max-w-5xl flex-col gap-3">
            <p className="text-xs leading-relaxed text-neutral-700 sm:text-sm">
              Usamos cookies de análise e marketing para medir o funil e
              melhorar sua experiência. Você pode aceitar ou recusar a qualquer
              momento.{" "}
              <Link
                href="/privacidade"
                className="font-medium text-neutral-900 underline underline-offset-2 hover:text-neutral-700"
              >
                Política de Privacidade
              </Link>
              .
            </p>

            <form action={dispatch} className="flex shrink-0 items-center gap-2">
              <button
                type="submit"
                name="choice"
                value="rejected"
                disabled={isPending}
                className="rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-50"
              >
                Recusar
              </button>
              <button
                type="submit"
                name="choice"
                value="accepted"
                disabled={isPending}
                className="rounded-lg bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50"
              >
                Aceitar cookies
              </button>
            </form>
          </div>
        </section>
        </>
      ) : null}
    </>
  );
}
