"use client";

import { Check } from "lucide-react";
import { startTransition, type Dispatch, type SetStateAction } from "react";
import { trackFunnelEvent } from "@/lib/analytics/events";
import { PLAN_ORDER, PLANS, type PlanId } from "@/lib/plans";
import type { CreatorStepId } from "../creator-steps";
import { formatReaisCompact } from "../theme-picker";

export interface PlanoStepProps {
  checkoutTargetPlan: PlanId;
  setCheckoutTargetPlan: Dispatch<SetStateAction<PlanId>>;
  setStep: Dispatch<SetStateAction<CreatorStepId>>;
}

export function PlanoStep({
  checkoutTargetPlan,
  setCheckoutTargetPlan,
  setStep,
}: PlanoStepProps) {
  return (
    <section
      aria-label="Escolha seu plano"
      className="flex flex-col gap-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div>
        <h2 className="text-base font-semibold text-neutral-900">
          Escolha seu plano
        </h2>
        <p className="mt-1 text-xs text-neutral-600">
          Pagamento único via Pix. Crie sua história primeiro, pague
          apenas quando estiver pronto para publicar.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {PLAN_ORDER.map((planId) => {
          const plan = PLANS[planId];
          const isSelected = checkoutTargetPlan === planId;
          return (
            <button
              key={planId}
              type="button"
              onClick={() => {
                trackFunnelEvent("plan_selected", { planId });
                startTransition(() => setCheckoutTargetPlan(planId));
              }}
              className={`flex flex-col gap-2.5 rounded-xl border p-4 text-left transition ${
                isSelected
                  ? "border-neutral-900 bg-neutral-50 ring-2 ring-neutral-900"
                  : "border-neutral-200 bg-white hover:border-neutral-400"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-neutral-900">
                  {plan.name}
                </span>
                {plan.highlighted ? (
                  <span className="rounded-full bg-neutral-900 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                    Mais escolhido
                  </span>
                ) : null}
              </div>

              <p className="text-lg font-bold text-neutral-900">
                {formatReaisCompact(plan.priceCents)}
              </p>

              <ul className="flex flex-col gap-1 text-xs text-neutral-600">
                <li className="flex items-start gap-1.5">
                  <Check
                    className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                    aria-hidden="true"
                  />
                  {plan.maxMoments === null
                    ? "Momentos ilimitados"
                    : `Até ${plan.maxMoments} momentos`}
                </li>
                <li className="flex items-start gap-1.5">
                  <Check
                    className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                    aria-hidden="true"
                  />
                  Até {plan.maxPhotos} fotos
                </li>
                <li className="flex items-start gap-1.5">
                  <Check
                    className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                    aria-hidden="true"
                  />
                  {plan.maxThemes === null
                    ? "Todos os temas"
                    : `${plan.maxThemes} temas`}
                </li>
                {plan.allowMusic ? (
                  <li className="flex items-start gap-1.5">
                    <Check
                      className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                      aria-hidden="true"
                    />
                    Música de fundo
                  </li>
                ) : null}
                {plan.allowSurpriseMode ? (
                  <li className="flex items-start gap-1.5">
                    <Check
                      className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                      aria-hidden="true"
                    />
                    Modo Surpresa
                  </li>
                ) : null}
                <li className="flex items-start gap-1.5">
                  <Check
                    className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                    aria-hidden="true"
                  />
                  {plan.editWindowDays === null
                    ? "Edição para sempre"
                    : `Edição por ${plan.editWindowDays} dias`}
                </li>
                {plan.allowAudioOrVideoMoments ? (
                  <li className="flex items-start gap-1.5">
                    <Check
                      className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                      aria-hidden="true"
                    />
                    Áudio e vídeo nos momentos
                  </li>
                ) : null}
                {plan.allowSealedMoments ? (
                  <li className="flex items-start gap-1.5">
                    <Check
                      className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                      aria-hidden="true"
                    />
                    Cartas lacradas
                  </li>
                ) : null}
                {plan.allowReaction ? (
                  <li className="flex items-start gap-1.5">
                    <Check
                      className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                      aria-hidden="true"
                    />
                    Reações de quem recebeu
                  </li>
                ) : null}
              </ul>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => startTransition(() => setStep("para-quem"))}
        className="rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800"
      >
        Continuar com {PLANS[checkoutTargetPlan].name}
      </button>
    </section>
  );
}
