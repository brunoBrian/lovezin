import { ArrowRight, Check, Eye, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandSeal } from "@/components/brand/brand-seal";
import { PricingSection } from "@/components/landing/pricing-section";
import { PLANS } from "@/lib/plans";
import { OCCASION_SEO, SITE_URL } from "@/lib/seo";
import { getOccasion, listOccasions, OCCASION_IDS } from "@/occasions";

interface PresenteOccasionPageProps {
  params: Promise<{ occasion: string }>;
}

export function generateStaticParams() {
  return OCCASION_IDS.map((occasion) => ({ occasion }));
}

export async function generateMetadata({
  params,
}: PresenteOccasionPageProps): Promise<Metadata> {
  const { occasion: occasionId } = await params;
  const occasion = getOccasion(occasionId);

  if (!occasion) {
    return { title: "Ocasião não encontrada" };
  }

  const seo = OCCASION_SEO[occasion.id];
  const canonicalPath = `/presente/${occasion.id}`;

  return {
    title: seo.title,
    description: seo.description,
    keywords: seo.keywords,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title: `${seo.title} · Recordarme`,
      description: seo.description,
      url: `${SITE_URL}${canonicalPath}`,
      type: "website",
      locale: "pt_BR",
      siteName: "Recordarme",
    },
  };
}

export default async function PresenteOccasionPage({
  params,
}: PresenteOccasionPageProps) {
  const { occasion: occasionId } = await params;
  const occasion = getOccasion(occasionId);

  if (!occasion) {
    notFound();
  }

  const seo = OCCASION_SEO[occasion.id];
  const otherOccasions = listOccasions().filter((o) => o.id !== occasion.id);
  const pageUrl = `${SITE_URL}/presente/${occasion.id}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Início",
            item: SITE_URL,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: occasion.label,
            item: pageUrl,
          },
        ],
      },
      {
        "@type": "Product",
        name: `${seo.title} — Recordarme`,
        description: seo.description,
        brand: { "@type": "Brand", name: "Recordarme" },
        url: pageUrl,
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: "BRL",
          lowPrice: (PLANS.essencial.priceCents / 100).toFixed(2),
          highPrice: (PLANS.inesquecivel.priceCents / 100).toFixed(2),
          offerCount: 3,
          availability: "https://schema.org/InStock",
        },
      },
    ],
  };

  return (
    <div className="min-h-screen bg-cream text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="sticky top-0 z-30 border-b border-line/80 bg-cream/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-ink"
          >
            <BrandSeal
              color="var(--color-brand)"
              letterColor="var(--color-cream)"
              size={24}
            />
            <span className="font-[family-name:var(--font-brand)]">
              Recordarme
            </span>
          </Link>

          <Link
            href={`/criar/${occasion.id}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 sm:text-sm"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Criar agora grátis
          </Link>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-16 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <section className="mx-auto flex max-w-3xl flex-col items-center gap-6 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/25 bg-brand/5 px-3.5 py-1 text-xs font-semibold text-brand">
            Presente digital · {occasion.label}
          </span>

          <h1 className="font-[family-name:var(--font-brand)] text-3xl font-bold tracking-tight text-ink sm:text-5xl">
            {seo.h1}
          </h1>

          <p className="text-base leading-relaxed text-ink-soft sm:text-lg">
            {seo.lead}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href={`/criar/${occasion.id}`}
              className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
            >
              {occasion.copy.ctaLabel}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href={`/exemplo/${occasion.id}`}
              className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-5 py-3 text-sm font-semibold text-ink transition hover:border-brand/40"
            >
              <Eye className="h-4 w-4 text-brand" aria-hidden="true" />
              Ver exemplo interativo
            </Link>
          </div>

          <ul className="mt-4 grid w-full grid-cols-1 gap-3 text-left sm:grid-cols-3">
            {seo.benefits.map((benefit) => (
              <li
                key={benefit}
                className="flex items-start gap-2.5 rounded-2xl border border-line bg-white p-4 text-sm text-ink shadow-xs"
              >
                <Check
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
        </section>

        <PricingSection />

        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-6">
          <h2 className="font-[family-name:var(--font-brand)] text-xl font-semibold text-ink">
            Outras ocasiões no Recordarme
          </h2>
          <div className="flex flex-wrap gap-2">
            {otherOccasions.map((other) => (
              <Link
                key={other.id}
                href={`/presente/${other.id}`}
                className="rounded-full border border-line bg-cream px-3.5 py-1.5 text-sm font-medium text-ink transition hover:border-brand/40 hover:text-brand"
              >
                Presente para {other.label}
              </Link>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-white/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-ink-soft sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} Recordarme.</p>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-ink hover:underline">
              Página inicial
            </Link>
            <Link href="/termos" className="hover:text-ink hover:underline">
              Termos de Uso
            </Link>
            <Link
              href="/privacidade"
              className="hover:text-ink hover:underline"
            >
              Privacidade
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
