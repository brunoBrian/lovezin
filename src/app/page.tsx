import type { Metadata } from "next";
import Link from "next/link";
import { BrandSeal } from "@/components/brand/brand-seal";
import { AnimatedStepper } from "@/components/landing/animated-stepper";
import { FAQ_ITEMS, FaqSection } from "@/components/landing/faq-section";
import { HeroBrand } from "@/components/landing/hero-brand";
import { LandingViewTracker } from "@/components/landing/landing-tracker";
import {
  OccasionsShowcase,
  type ShowcaseOccasionItem,
} from "@/components/landing/occasions-showcase";
import { PricingSection } from "@/components/landing/pricing-section";
import { ScrollReveal } from "@/components/landing/scroll-reveal";
import { PLANS } from "@/lib/plans";
import { SITE_URL } from "@/lib/seo";
import { listOccasions } from "@/occasions";
import { getTheme } from "@/themes";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

const HOW_IT_WORKS_STEPS = [
  {
    step: "1",
    title: "Entrevista guiada + Rascunho mágico",
    description:
      "Responda poucas perguntas sobre quem você ama — ou conte por áudio — e nossa IA organiza sua história com emoção, pronta para você editar cada palavra.",
    icon: "Wand2",
  },
  {
    step: "2",
    title: "Modo Surpresa e toque pessoal",
    description:
      "Adicione fotos, trilha sonora, cartas lacradas, proteção por PIN e agende a abertura para o instante exato da surpresa.",
    icon: "Gift",
  },
  {
    step: "3",
    title: "QR Code A6 pronto + Edição pós-compra",
    description:
      "Assim que o Pix confirma, você recebe o link permanente e o cartão com QR Code A6 para imprimir, além de poder editar sua história depois.",
    icon: "QrCode",
  },
] as const;

export default function HomePage() {
  const occasions = listOccasions();
  const showcaseItems: ShowcaseOccasionItem[] = occasions.map((occasion) => {
    const defaultTheme = getTheme(occasion.defaultTheme);
    return {
      id: occasion.id,
      label: occasion.label,
      heroTitle: occasion.copy.heroTitle,
      heroSubtitle: occasion.copy.heroSubtitle,
      ctaLabel: occasion.copy.ctaLabel,
      accentColor: defaultTheme.cssVars["--accent"],
      bgColor: defaultTheme.cssVars["--bg"],
      themeName: defaultTheme.name,
    };
  });

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "Recordarme",
        url: SITE_URL,
        logo: `${SITE_URL}/icon`,
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: "Recordarme",
        inLanguage: "pt-BR",
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "Product",
        "@id": `${SITE_URL}/#product`,
        name: "Recordarme — Presente Digital Personalizado com QR Code",
        description:
          "Crie uma história digital interativa com fotos, linha do tempo, música, envelope 3D, proteção por PIN e cartão com QR Code para presentear quem você ama.",
        brand: { "@type": "Brand", name: "Recordarme" },
        url: SITE_URL,
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: "BRL",
          lowPrice: (PLANS.essencial.priceCents / 100).toFixed(2),
          highPrice: (PLANS.inesquecivel.priceCents / 100).toFixed(2),
          offerCount: 3,
          availability: "https://schema.org/InStock",
        },
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE_URL}/#faq`,
        mainEntity: FAQ_ITEMS.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer,
          },
        })),
      },
    ],
  };

  return (
    <div className="min-h-screen bg-cream text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <LandingViewTracker />

      <header className="sticky top-0 z-30 border-b border-line/80 bg-cream/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-ink"
          >
            <BrandSeal color="var(--color-brand)" letterColor="var(--color-cream)" size={24} />
            <span className="font-[family-name:var(--font-brand)]">
              Recordarme
            </span>
          </Link>

          <nav
            aria-label="Navegação principal"
            className="flex flex-wrap items-center gap-3 sm:gap-5"
          >
            <a
              href="#como-funciona"
              className="hidden text-xs font-medium text-ink-soft transition hover:text-ink sm:inline"
            >
              Como funciona
            </a>
            <a
              href="#planos"
              className="hidden text-xs font-medium text-ink-soft transition hover:text-ink sm:inline"
            >
              Planos
            </a>
            <a
              href="#faq"
              className="hidden text-xs font-medium text-ink-soft transition hover:text-ink sm:inline"
            >
              Dúvidas
            </a>
            <Link
              href="/editar"
              className="rounded-lg border border-line bg-white px-3.5 py-2 text-xs font-medium text-ink-soft transition hover:border-brand/40 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Já criou um presente? Editar minha história
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-16 px-4 py-12 sm:gap-20 sm:px-6 sm:py-16 lg:px-8">
        <HeroBrand />

        <section
          id="ocasioes"
          aria-labelledby="occasions-heading"
          className="flex flex-col gap-6"
        >
          <OccasionsShowcase items={showcaseItems} />
        </section>

        <section
          id="como-funciona"
          aria-labelledby="how-it-works-heading"
          className="flex flex-col gap-6"
        >
          <ScrollReveal>
            <div className="flex flex-col gap-2 text-center">
              <h2
                id="how-it-works-heading"
                className="text-2xl font-bold tracking-tight text-ink sm:text-3xl"
              >
                Como funciona
              </h2>
              <p className="mx-auto max-w-2xl text-sm text-ink-soft sm:text-base">
                Do rascunho à entrega emocionante em três passos simples.
              </p>
            </div>
          </ScrollReveal>

          <AnimatedStepper steps={HOW_IT_WORKS_STEPS} />

          <div className="hidden gap-6 md:grid md:grid-cols-3">
            {HOW_IT_WORKS_STEPS.map((item, i) => (
              <ScrollReveal key={item.step} delay={i * 0.1}>
                <p className="text-center text-sm leading-relaxed text-ink-soft">
                  {item.description}
                </p>
              </ScrollReveal>
            ))}
          </div>
        </section>

        <PricingSection />

        <FaqSection />
      </main>

      <footer className="border-t border-line bg-white/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8 text-xs text-ink-soft sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-b border-line/70 pb-4 sm:justify-start">
            <span className="font-semibold text-ink">Presentes por ocasião:</span>
            {occasions.map((occ) => (
              <Link
                key={occ.id}
                href={`/presente/${occ.id}`}
                className="transition hover:text-ink hover:underline"
              >
                {occ.label}
              </Link>
            ))}
          </div>
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <p>© {new Date().getFullYear()} Recordarme. Todos os direitos reservados.</p>
            <div className="flex flex-wrap items-center gap-5">
              <Link
                href="/editar"
                className="font-medium hover:text-ink hover:underline"
              >
                Editar minha história
              </Link>
              <Link
                href="/termos"
                className="font-medium hover:text-ink hover:underline"
              >
                Termos de Uso
              </Link>
              <Link
                href="/privacidade"
                className="font-medium hover:text-ink hover:underline"
              >
                Política de Privacidade
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
