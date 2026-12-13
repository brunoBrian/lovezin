import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ConsentBanner } from "@/components/analytics/consent-banner";
import {
  CONSENT_COOKIE_NAME,
  parseConsentValue,
} from "@/lib/analytics/consent";
import { BRAND_FONT_CLASS } from "@/brand/fonts";
import { ALL_THEME_FONT_CLASSES } from "@/themes/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Recordarme — Transforme lembranças em um presente emocionante",
    template: "%s · Recordarme",
  },
  description:
    "Transforme suas lembranças em uma história emocionante de presente. Fotos, linha do tempo, música e QR Code — crie grátis, pague uma vez via Pix.",
  metadataBase: new URL(
    process.env.APP_URL?.trim() || "https://recordarme.com.br"
  ),
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Recordarme",
  },
  twitter: {
    card: "summary_large_image",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const initialConsent = parseConsentValue(
    cookieStore.get(CONSENT_COOKIE_NAME)?.value
  );

  return (
    <html lang="pt-BR" className={`${ALL_THEME_FONT_CLASSES} ${BRAND_FONT_CLASS}`}>
      <body className="antialiased">
        {children}
        <ConsentBanner
          initialConsent={initialConsent}
          posthogKey={process.env.NEXT_PUBLIC_POSTHOG_KEY}
          posthogHost={process.env.NEXT_PUBLIC_POSTHOG_HOST}
          metaPixelId={process.env.NEXT_PUBLIC_META_PIXEL_ID}
          googleAdsId={process.env.NEXT_PUBLIC_GOOGLE_ADS_ID}
          googleAdsConversionLabel={
            process.env.NEXT_PUBLIC_GOOGLE_ADS_CONVERSION_LABEL
          }
        />
      </body>
    </html>
  );
}
