import {
  ArrowRight,
  HeartHandshake,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { AnimatedStepper } from "@/components/landing/animated-stepper";
import { FaqSection } from "@/components/landing/faq-section";
import { FloatingPhotos } from "@/components/landing/floating-photos";
import { PhoneMockup } from "@/components/landing/phone-mockup";
import {
  LandingViewTracker,
  OccasionCardLink,
} from "@/components/landing/landing-tracker";
import {
  PolaroidCard,
  PolaroidCardContainer,
} from "@/components/landing/polaroid-card";
import { PricingSection } from "@/components/landing/pricing-section";
import { ScrollReveal } from "@/components/landing/scroll-reveal";
import { listOccasions } from "@/occasions";
import { getTheme } from "@/themes";

const POLAROID_ROTATIONS = [-2, 1.5, -1, 2, -1.5, 1] as const;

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

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#231B15]">
      <LandingViewTracker />

      <header className="border-b border-[#E5D9C8] bg-white/80 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-[#231B15]"
          >
            <HeartHandshake
              className="h-5 w-5 text-[#8B2635]"
              aria-hidden="true"
            />
            <span>Recordarme</span>
          </Link>

          <nav
            aria-label="Navegação principal"
            className="flex flex-wrap items-center gap-3 sm:gap-5"
          >
            <a
              href="#como-funciona"
              className="hidden text-xs font-medium text-[#5C4D42] transition hover:text-[#231B15] sm:inline"
            >
              Como funciona
            </a>
            <a
              href="#planos"
              className="hidden text-xs font-medium text-[#5C4D42] transition hover:text-[#231B15] sm:inline"
            >
              Planos
            </a>
            <a
              href="#faq"
              className="hidden text-xs font-medium text-[#5C4D42] transition hover:text-[#231B15] sm:inline"
            >
              Dúvidas
            </a>
            <Link
              href="/editar"
              className="rounded-lg border border-[#E5D9C8] bg-white px-3.5 py-2 text-xs font-medium text-[#5C4D42] transition hover:border-[#8B2635]/40 hover:text-[#231B15] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
            >
              Já criou um presente? Editar minha história
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-16 px-4 py-12 sm:gap-20 sm:px-6 sm:py-16 lg:px-8">
        <section className="relative mx-auto flex max-w-4xl flex-col items-center gap-8 rounded-3xl bg-gradient-to-br from-[#FAF6F0] via-[#F0E8DC] to-[#E5D9C8] px-6 py-16 text-center sm:flex-row sm:gap-12 sm:px-12 sm:text-left">
          <FloatingPhotos />

          <div className="relative z-10 flex flex-1 flex-col items-center sm:items-start">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-[#E5D9C8] bg-white px-3 py-1 text-xs font-medium text-[#8B2635]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Presente digital personalizado em minutos
            </p>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#231B15] sm:text-5xl">
              Transforme suas lembranças em uma história emocionante de presente
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#5C4D42] sm:text-lg">
              Reúna fotos, linha do tempo, música e uma carta especial em uma
              página exclusiva com QR Code para surpreender quem você ama — sem
              precisar saber escrever bem.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
              <a
                href="#ocasioes"
                className="inline-flex items-center gap-2 rounded-xl bg-[#8B2635] px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#731E2B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
              >
                <span>Escolher ocasião e criar grátis</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href="#planos"
                className="inline-flex items-center rounded-xl border border-[#E5D9C8] bg-white px-5 py-3 text-sm font-semibold text-[#231B15] transition hover:border-[#8B2635]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
              >
                Ver planos a partir de R$ 19,90
              </a>
            </div>
          </div>

          <div className="hidden shrink-0 sm:block">
            <PhoneMockup />
          </div>
        </section>

        <section
          id="ocasioes"
          aria-labelledby="occasions-heading"
          className="flex flex-col gap-6"
        >
          <ScrollReveal>
            <div className="flex flex-col gap-1 text-center sm:text-left">
              <h2
                id="occasions-heading"
                className="text-2xl font-bold tracking-tight text-[#231B15] sm:text-3xl"
              >
                Para qual ocasião você quer criar hoje?
              </h2>
              <p className="text-sm text-[#5C4D42] sm:text-base">
                Escolha o formato ideal ou veja um exemplo real antes de começar.
              </p>
            </div>
          </ScrollReveal>

          <PolaroidCardContainer>
            {occasions.map((occasion, i) => {
              const defaultTheme = getTheme(occasion.defaultTheme);
              const accentColor = defaultTheme.cssVars["--accent"];

              return (
                <PolaroidCard
                  key={occasion.id}
                  rotation={POLAROID_ROTATIONS[i % POLAROID_ROTATIONS.length] ?? 0}
                  accentColor={accentColor}
                  bgColor={defaultTheme.cssVars["--bg"]}
                  label={occasion.copy.heroTitle.slice(0, 30)}
                >
                  <div>
                    <h3 className="mt-4 text-xl font-semibold text-[#231B15]">
                      <OccasionCardLink
                        href={`/criar/${occasion.id}`}
                        occasionId={occasion.id}
                        className="transition hover:text-[#8B2635] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
                      >
                        {occasion.label}
                      </OccasionCardLink>
                    </h3>

                    <p className="mt-2 text-sm font-medium leading-snug text-[#231B15]/90">
                      {occasion.copy.heroTitle}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-[#5C4D42]">
                      {occasion.copy.heroSubtitle}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0E8DC] pt-4">
                    <OccasionCardLink
                      href={`/criar/${occasion.id}`}
                      occasionId={occasion.id}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8B2635] transition hover:gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
                    >
                      <span>{occasion.copy.ctaLabel}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </OccasionCardLink>

                    <Link
                      href={`/exemplo/${occasion.id}`}
                      aria-label={`Ver exemplo de ${occasion.label}`}
                      className="rounded-lg border border-[#E5D9C8] bg-[#FAF6F0] px-3 py-1.5 text-xs font-medium text-[#5C4D42] transition hover:border-[#8B2635]/40 hover:text-[#231B15] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
                    >
                      Ver exemplo
                    </Link>
                  </div>
                </PolaroidCard>
              );
            })}
          </PolaroidCardContainer>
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
                className="text-2xl font-bold tracking-tight text-[#231B15] sm:text-3xl"
              >
                Como funciona
              </h2>
              <p className="mx-auto max-w-2xl text-sm text-[#5C4D42] sm:text-base">
                Do rascunho à entrega emocionante em três passos simples.
              </p>
            </div>
          </ScrollReveal>

          <AnimatedStepper steps={HOW_IT_WORKS_STEPS} />

          <div className="hidden gap-6 md:grid md:grid-cols-3">
            {HOW_IT_WORKS_STEPS.map((item, i) => (
              <ScrollReveal key={item.step} delay={i * 0.1}>
                <p className="text-center text-sm leading-relaxed text-[#5C4D42]">
                  {item.description}
                </p>
              </ScrollReveal>
            ))}
          </div>
        </section>

        <PricingSection />

        <FaqSection />
      </main>

      <footer className="border-t border-[#E5D9C8] bg-white/80">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-[#5C4D42] sm:flex-row sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} Recordarme. Todos os direitos reservados.</p>
          <div className="flex flex-wrap items-center gap-5">
            <Link
              href="/editar"
              className="font-medium hover:text-[#231B15] hover:underline"
            >
              Editar minha história
            </Link>
            <Link
              href="/termos"
              className="font-medium hover:text-[#231B15] hover:underline"
            >
              Termos de Uso
            </Link>
            <Link
              href="/privacidade"
              className="font-medium hover:text-[#231B15] hover:underline"
            >
              Política de Privacidade
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
