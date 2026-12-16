import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ConsentBanner } from "@/components/analytics/consent-banner";
import {
  CONSENT_COOKIE_NAME,
  parseConsentValue,
} from "@/lib/analytics/consent";
import { BRAND_FONT_CLASS } from "@/brand/fonts";
import { ALL_THEME_FONT_CLASSES } from "@/themes/fonts";
import { SITE_KEYWORDS, SITE_URL } from "@/lib/seo";
import "./globals.css";

const googleVerification = process.env.GOOGLE_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  title: {
    default:
      "Recordarme — Presente Digital Personalizado com Fotos, Música e QR Code",
    template: "%s · Recordarme",
  },
  description:
    "Crie um presente digital inesquecível com fotos, linha do tempo, música, envelope 3D e QR Code. Ideal para casal, Dia das Mães, aniversário e homenagens. Pagamento único via Pix.",
  keywords: SITE_KEYWORDS,
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Recordarme",
    url: SITE_URL,
  },
  twitter: {
    card: "summary_large_image",
  },
  ...(googleVerification
    ? { verification: { google: googleVerification } }
    : {}),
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
