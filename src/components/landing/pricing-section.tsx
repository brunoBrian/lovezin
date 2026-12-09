import { Check, Sparkles } from "lucide-react";
import Link from "next/link";
import { GlowCard } from "@/components/landing/glow-card";
import { ScrollReveal } from "@/components/landing/scroll-reveal";
import { PLAN_ORDER, PLANS, type PlanDefinition } from "@/lib/plans";

function formatPriceCents(cents: number): string {
  return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
}

function getPlanFeatures(plan: PlanDefinition): string[] {
  const features: string[] = [
    plan.maxMoments === null
      ? "Momentos ilimitados na linha do tempo"
      : `Até ${plan.maxMoments} momentos na linha do tempo`,
    `Até ${plan.maxPhotos} fotos`,
    plan.maxThemes === null
      ? "Todos os temas exclusivos da ocasião"
      : `${plan.maxThemes} temas selecionados da ocasião`,
  ];

  if (plan.aiAccess === "free_trial_only") {
    features.push("1 teste grátis com IA para experimentar");
  } else {
    features.push(
      `${plan.aiRewritesLimit} melhorias com IA e ${plan.aiMagicDraftsLimit} rascunhos mágicos`
    );
  }

  if (plan.allowMusic) {
    features.push("Música de fundo integrada");
  }

  if (plan.allowSurpriseMode) {
    features.push("Modo Surpresa antes de revelar");
  }

  features.push(
    plan.editWindowDays === null
      ? "Edição pós-compra liberada para sempre"
      : `Edição pós-compra por ${plan.editWindowDays} dias`
  );

  if (plan.allowTellByAudio) {
    features.push("Conte por áudio com transcrição e IA");
  }

  if (plan.allowAudioOrVideoMoments) {
    features.push("Momentos em áudio e vídeo");
  }

  if (plan.allowSealedMoments) {
    features.push("Cartas lacradas para abrir em datas futuras");
  }

  if (plan.allowReaction) {
    features.push("Reação e recado de quem recebeu");
  }

  return features;
}

export function PricingSection() {
  return (
    <section
      id="planos"
      aria-labelledby="pricing-heading"
      className="flex flex-col gap-6"
    >
      <ScrollReveal>
        <div className="flex flex-col gap-2 text-center">
          <h2
            id="pricing-heading"
            className="text-2xl font-bold tracking-tight text-[#231B15] sm:text-3xl"
          >
            Planos transparentes, pagamento único via Pix
          </h2>
          <p className="mx-auto max-w-2xl text-sm text-[#5C4D42] sm:text-base">
            Crie gratuitamente, visualize como vai ficar e pague apenas uma vez
            quando estiver pronto para presentear.
          </p>
        </div>
      </ScrollReveal>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {PLAN_ORDER.map((planId, index) => {
          const plan = PLANS[planId];
          const features = getPlanFeatures(plan);

          const cardClasses = `relative flex flex-col justify-between rounded-2xl border p-6 shadow-xs transition ${
            plan.highlighted
              ? "border-[#8B2635] bg-white ring-2 ring-[#8B2635]/15"
              : "border-[#E5D9C8] bg-white"
          }`;

          const cardContent = (
            <article
              key={plan.id}
              className={plan.highlighted ? undefined : cardClasses}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xl font-semibold text-[#231B15]">
                    {plan.name}
                  </h3>
                  {plan.highlighted && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#8B2635] px-2.5 py-0.5 text-xs font-semibold text-white">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      Recomendado
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold tracking-tight text-[#231B15]">
                    {formatPriceCents(plan.priceCents)}
                  </span>
                  <span className="text-xs font-medium text-[#5C4D42]">
                    pagamento único
                  </span>
                </div>

                <ul className="mt-6 flex flex-col gap-2.5 text-sm text-[#5C4D42]">
                  {features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#8B2635]"
                        aria-hidden="true"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8">
                <Link
                  href={`/criar/casal?plano=${planId}`}
                  className={`inline-flex w-full items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635] ${
                    plan.highlighted
                      ? "bg-[#8B2635] text-white hover:bg-[#731E2B]"
                      : "border border-[#E5D9C8] bg-[#FAF6F0] text-[#231B15] hover:border-[#8B2635]/40 hover:bg-white"
                  }`}
                >
                  Começar com {plan.name}
                </Link>
              </div>
            </article>
          );

          if (plan.highlighted) {
            return (
              <GlowCard key={plan.id} className={cardClasses}>
                {cardContent}
              </GlowCard>
            );
          }

          return (
            <ScrollReveal key={plan.id} delay={index * 0.1}>
              {cardContent}
            </ScrollReveal>
          );
        })}
      </div>
    </section>
  );
}
