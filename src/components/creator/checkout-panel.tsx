"use client";

import Image from "next/image";
import Link from "next/link";
import { AlertCircle, Copy, ExternalLink } from "lucide-react";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useState,
} from "react";
import {
  checkPaymentStatusAction,
  createCheckoutPixAction,
  simulateDevPixApprovalAction,
  type CheckoutState,
} from "@/actions/checkout";
import { BrandSeal } from "@/components/brand/brand-seal";
import { Button } from "@/components/ui/button";
import { trackFunnelEvent } from "@/lib/analytics/events";
import { applyDiscountCents, getActiveDiscount } from "@/lib/discount";
import {
  getUpgradePriceCents,
  PLAN_ORDER,
  PLAN_RANK,
  PLANS,
  validateStoryAgainstPlan,
  type PlanExcess,
  type PlanId,
  type StoryPlanCheckInput,
} from "@/lib/plans";
import {
  choosePlan,
  describeExcess,
  type PlanChoiceResult,
} from "./plan-choice";
import { formatReaisCompact } from "./theme-picker";

export interface CheckoutPanelProps {
  storyId: string;
  shortCode: string;
  initialEmail?: string | null;
  initialPlanId?: PlanId;
  currentPaidPlanId?: PlanId | null;
  promoCode?: string | null;
  discountPercent?: number | null;
  discountExpiresAt?: string | null;
  /** Conteúdo atual da história, para avisar excessos ao escolher um plano. */
  planCheckInput: StoryPlanCheckInput;
  /** Plano efetivamente aplicado (escolha que comporta, "Usar plano X" ou "Voltar e ajustar"). */
  onPlanApplied: (planId: PlanId) => void;
  /** "Voltar e ajustar": levar a pessoa até o conteúdo que excede o plano aplicado. */
  onAdjust: (excesses: PlanExcess[]) => void;
  onPaymentApproved?: (planId: PlanId) => void;
}

type PlanWarning = Extract<PlanChoiceResult, { kind: "warn" }>;

const INITIAL_CHECKOUT_STATE: CheckoutState = { status: "idle" };

function formatPriceCents(cents: number): string {
  return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
}

export function CheckoutPanel({
  storyId,
  shortCode,
  initialEmail = "",
  initialPlanId = "completo",
  currentPaidPlanId = null,
  promoCode = null,
  discountPercent = null,
  discountExpiresAt = null,
  planCheckInput,
  onPlanApplied,
  onAdjust,
  onPaymentApproved,
}: CheckoutPanelProps) {
  const emailInputId = useId();
  const pixBlockedReasonId = useId();
  const effectivePromoCode =
    promoCode && promoCode.trim().toUpperCase() !== "TESTE"
      ? promoCode.trim()
      : null;

  const defaultPlan: PlanId =
    currentPaidPlanId && PLAN_RANK[initialPlanId] <= PLAN_RANK[currentPaidPlanId]
      ? currentPaidPlanId === "essencial"
        ? "completo"
        : "inesquecivel"
      : initialPlanId;

  const [selectedPlan, setSelectedPlan] = useState<PlanId>(defaultPlan);

  useEffect(() => {
    startTransition(() => {
      setSelectedPlan(defaultPlan);
    });
  }, [defaultPlan]);
  const [email, setEmail] = useState(initialEmail ?? "");

  useEffect(() => {
    if (initialEmail && !email) {
      startTransition(() => setEmail(initialEmail));
    }
  }, [initialEmail, email]);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [paymentApproved, setPaymentApproved] = useState(false);
  const [simulatingDevPayment, setSimulatingDevPayment] = useState(false);
  // Escolha provisória de um plano menor: não muda `selectedPlan` até a
  // pessoa decidir ("Usar plano X" ou "Voltar e ajustar").
  const [planWarning, setPlanWarning] = useState<PlanWarning | null>(null);
  // O aviso de excesso devolvido pelo servidor fica obsoleto assim que a
  // pessoa mexe no plano; volta a valer no próximo "Gerar Pix".
  const [serverExcessDismissed, setServerExcessDismissed] = useState(false);

  const [state, dispatch, isPending] = useActionState<CheckoutState, FormData>(
    createCheckoutPixAction,
    INITIAL_CHECKOUT_STATE
  );

  function applyPlan(planId: PlanId) {
    trackFunnelEvent("plan_selected", { planId });
    startTransition(() => {
      setSelectedPlan(planId);
      setPlanWarning(null);
      setServerExcessDismissed(true);
    });
    onPlanApplied(planId);
  }

  function handlePlanClick(planId: PlanId) {
    const result = choosePlan(planCheckInput, planId);
    if (result.kind === "apply") {
      applyPlan(result.planId);
      return;
    }
    startTransition(() => {
      setPlanWarning(result);
      setServerExcessDismissed(true);
    });
  }

  function adjustFor(planId: PlanId, excesses: PlanExcess[]) {
    applyPlan(planId);
    onAdjust(excesses);
  }

  useEffect(() => {
    if (state.status === "created") {
      trackFunnelEvent("payment_created", {
        planId: state.planId,
        amountCents: state.amountCents,
        paymentId: state.paymentId,
      });
    }
  }, [state]);

  // Poll Mercado Pago payment status every 3s while Pix is pending
  useEffect(() => {
    if (state.status !== "created" || paymentApproved) {
      return;
    }

    let cancelled = false;
    const poll = async () => {
      try {
        const result = await checkPaymentStatusAction(state.paymentId);
        if (!cancelled && result.status === "APPROVED") {
          trackFunnelEvent("payment_approved", {
            planId: state.planId,
            amountCents: state.amountCents,
            paymentId: state.paymentId,
          });
          startTransition(() => {
            setPaymentApproved(true);
          });
          onPaymentApproved?.(state.planId);
        }
      } catch {
        // Keep polling on transient errors
      }
    };

    const intervalId = window.setInterval(poll, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [state, paymentApproved, onPaymentApproved]);

  async function handleCopyPix(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      startTransition(() => {
        setCopyFailed(false);
        setCopied(true);
      });
      window.setTimeout(() => {
        startTransition(() => setCopied(false));
      }, 2500);
    } catch {
      // Clipboard unavailable: select the code so the user can copy it by hand.
      const field = document.getElementById("pix-copy-paste");
      if (field instanceof HTMLTextAreaElement) {
        field.focus();
        field.select();
      }
      startTransition(() => setCopyFailed(true));
    }
  }

  if (paymentApproved) {
    return (
      <section
        aria-label="Pagamento confirmado"
        className="flex flex-col gap-4 rounded-2xl border border-emerald-300 bg-emerald-50 p-6 text-emerald-950"
      >
        <div className="flex items-center gap-2">
          <BrandSeal
            color="var(--color-brand)"
            letterColor="var(--color-cream)"
            size={24}
          />
          <h3 className="text-lg font-semibold">
            Carta lacrada! Sua história está no ar.
          </h3>
        </div>
        <p className="text-sm text-emerald-900">
          Enviamos o QR Code para presente e o seu link de edição para o e-mail
          informado.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href={`/h/${shortCode}`}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Ver minha história
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href={`/q/${shortCode}`}
            className="inline-flex items-center gap-2 rounded-lg border border-emerald-700 bg-white px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
          >
            Abrir link do QR Code
          </Link>
        </div>
      </section>
    );
  }

  // Excesso apontado pelo servidor: sugere o menor plano que comporta o
  // conteúdo atual (mesma regra do aviso provisório); `null` = nenhum comporta.
  const showServerExcess = state.status === "excess" && !serverExcessDismissed;
  const serverChoice = showServerExcess
    ? choosePlan(planCheckInput, state.planId)
    : null;
  const recommendedPlan =
    serverChoice?.kind === "warn" ? serverChoice.suggested : null;
  // O servidor acusa excesso, mas o que está na tela cabe no plano: há itens
  // salvos que o criador não mostra. Recarregar traz o estado do servidor.
  const serverOnlyExcess = serverChoice?.kind === "apply";

  const selectedPlanExcess = validateStoryAgainstPlan(
    planCheckInput,
    selectedPlan
  );
  const pixBlocked = selectedPlanExcess.length > 0;
  const activeDiscount = !currentPaidPlanId
    ? getActiveDiscount(discountPercent, discountExpiresAt)
    : null;

  return (
    <section
      aria-label={
        currentPaidPlanId ? "Upgrade de plano via Pix" : "Finalizar via Pix"
      }
      className="flex flex-col gap-5 rounded-2xl border border-line bg-white p-5 shadow-xs sm:p-6"
    >
      <div>
        <h3 className="text-lg font-semibold text-ink">
          {currentPaidPlanId
            ? "Faça upgrade do seu plano"
            : "Finalize e publique sua história"}
        </h3>
        <p className="mt-1 text-sm text-ink-soft">
          Pagamento único via Pix. Liberação imediata com QR Code para
          presentear.
        </p>
        {effectivePromoCode ? (
          <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
            Cupom {effectivePromoCode.toUpperCase()} aplicado — R$ 0,01
          </p>
        ) : activeDiscount ? (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-900">
            Desconto exclusivo de {activeDiscount.percent}% OFF aplicado
            automaticamente!
          </p>
        ) : null}
      </div>

      <form
        action={(formData) => {
          setServerExcessDismissed(false);
          dispatch(formData);
        }}
        className="flex flex-col gap-4"
      >
        <input type="hidden" name="storyId" value={storyId} />
        {effectivePromoCode ? (
          <input type="hidden" name="promoCode" value={effectivePromoCode} />
        ) : null}

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-ink">
            Plano
          </legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {PLAN_ORDER.map((planId) => {
              const plan = PLANS[planId];
              const isDisabledPlan =
                currentPaidPlanId !== null &&
                PLAN_RANK[planId] <= PLAN_RANK[currentPaidPlanId];
              const isSelected = selectedPlan === planId;
              const priceCents =
                currentPaidPlanId && !isDisabledPlan
                  ? getUpgradePriceCents(currentPaidPlanId, planId)
                  : plan.priceCents;

              return (
                <label
                  key={planId}
                  className={`flex flex-col justify-between gap-2 rounded-xl border p-4 transition ${
                    isSelected
                      ? "border-brand bg-cream ring-2 ring-brand"
                      : "border-line bg-white hover:border-ink-soft"
                  } ${
                    isDisabledPlan
                      ? "cursor-not-allowed opacity-50"
                      : "cursor-pointer"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="planId"
                        value={planId}
                        checked={isSelected}
                        disabled={isDisabledPlan}
                        onChange={() => handlePlanClick(planId)}
                        className="h-4 w-4 accent-brand"
                      />
                      <span className="text-sm font-semibold text-ink">
                        {plan.name}
                      </span>
                    </div>
                    {plan.highlighted ? (
                      <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                        Mais escolhido
                      </span>
                    ) : null}
                  </div>

                  <p className="text-lg font-bold text-ink">
                    {currentPaidPlanId && !isDisabledPlan ? (
                      `+${formatReaisCompact(priceCents)}`
                    ) : activeDiscount ? (
                      <span className="inline-flex items-baseline gap-2">
                        <span className="text-xs font-normal text-ink-soft line-through">
                          {formatPriceCents(priceCents)}
                        </span>
                        <span className="text-emerald-700">
                          {formatPriceCents(
                            applyDiscountCents(priceCents, activeDiscount.percent)
                          )}
                        </span>
                      </span>
                    ) : (
                      formatPriceCents(priceCents)
                    )}
                  </p>

                  <ul className="flex flex-col gap-1 text-sm text-ink-soft">
                    <li>
                      {plan.maxMoments === null
                        ? "Momentos ilimitados"
                        : `Até ${plan.maxMoments} momentos`}
                    </li>
                    <li>Até {plan.maxPhotos} fotos</li>
                    <li>
                      {plan.maxThemes === null
                        ? "Todos os temas"
                        : `${plan.maxThemes} temas`}
                    </li>
                    <li>
                      {plan.editWindowDays === null
                        ? "Edição para sempre"
                        : `Edição por ${plan.editWindowDays} dias`}
                    </li>
                  </ul>
                </label>
              );
            })}
          </div>
        </fieldset>

        {planWarning ? (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
          >
            <div className="flex items-start gap-2">
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <div className="flex flex-col gap-2">
                <p className="font-semibold">
                  Sua história não cabe no plano{" "}
                  {PLANS[planWarning.chosen].name}.
                </p>
                <ul className="list-disc space-y-1 pl-5">
                  {planWarning.excesses.map((item) => (
                    <li key={item.kind}>
                      {describeExcess(item, planWarning.chosen)}
                    </li>
                  ))}
                </ul>
                {planWarning.suggested === null ? (
                  <p>
                    Nenhum plano comporta todo esse conteúdo. Remova alguns
                    itens para continuar.
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {planWarning.suggested !== null ? (
                <Button
                  onClick={() =>
                    planWarning.suggested && applyPlan(planWarning.suggested)
                  }
                >
                  Usar plano {PLANS[planWarning.suggested].name}
                </Button>
              ) : null}
              <Button
                variant="secondary"
                onClick={() =>
                  adjustFor(planWarning.chosen, planWarning.excesses)
                }
              >
                Voltar e ajustar
              </Button>
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={emailInputId}
            className="text-sm font-medium text-ink"
          >
            Seu e-mail para receber o QR Code e link de edição
          </label>
          <input
            id={emailInputId}
            type="email"
            name="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@exemplo.com"
            className="rounded-lg border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Button variant="primary"
            type="submit"
            disabled={isPending || pixBlocked}
            aria-describedby={pixBlocked ? pixBlockedReasonId : undefined}
            className="justify-center"
          >
            {isPending ? "Gerando Pix..." : "Gerar Pix"}
          </Button>
          {pixBlocked ? (
            <p id={pixBlockedReasonId} className="text-sm text-amber-900">
              Remova os itens fora do plano {PLANS[selectedPlan].name} para
              gerar o Pix.
            </p>
          ) : null}
        </div>
      </form>

      {state.status === "excess" && showServerExcess ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <div className="flex items-start gap-2">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div className="flex flex-col gap-2">
              <p className="font-semibold">{state.message}</p>
              <ul className="list-disc space-y-1 pl-5">
                {state.excess.map((item) => (
                  <li key={item.kind}>
                    {describeExcess(item, state.planId)}
                  </li>
                ))}
              </ul>
              {serverOnlyExcess ? (
                <p>
                  O que aparece aqui cabe no plano {PLANS[state.planId].name},
                  mas encontramos itens salvos que não estão na tela. Recarregue
                  a página para atualizar sua história e tente de novo.
                </p>
              ) : recommendedPlan === null ? (
                <p>
                  Nenhum plano comporta todo esse conteúdo. Remova alguns
                  itens para continuar.
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {serverOnlyExcess ? (
              <Button onClick={() => window.location.reload()}>
                Recarregar página
              </Button>
            ) : (
              <>
                {recommendedPlan !== null ? (
                  <Button onClick={() => applyPlan(recommendedPlan)}>
                    Usar plano {PLANS[recommendedPlan].name}
                  </Button>
                ) : null}
                <Button
                  variant="secondary"
                  onClick={() => adjustFor(state.planId, state.excess)}
                >
                  Voltar e ajustar
                </Button>
              </>
            )}
          </div>
        </div>
      ) : null}

      {state.status === "error" ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {state.message}
        </div>
      ) : null}

      {state.status === "created" ? (
        <div
          aria-live="polite"
          className="flex flex-col items-center gap-4 rounded-xl border border-line bg-cream p-5 text-center"
        >
          <p className="text-sm font-semibold text-ink">
            Escaneie o QR Code ou copie o código Pix ({formatPriceCents(state.amountCents)})
          </p>
          <p className="-mt-2 text-sm text-ink-soft sm:hidden">
            Pagando pelo celular? Copie o código e cole na área Pix do app do
            seu banco.
          </p>

          {state.pixQrCode.startsWith("data:image/") ? (
            <Image
              src={state.pixQrCode}
              alt="QR Code Pix para pagamento"
              width={200}
              height={200}
              unoptimized
              className="order-2 h-40 w-40 rounded-lg border border-line bg-white p-2 sm:order-none sm:h-[200px] sm:w-[200px]"
            />
          ) : state.pixQrCode ? (
            <Image
              src={`data:image/png;base64,${state.pixQrCode}`}
              alt="QR Code Pix para pagamento"
              width={200}
              height={200}
              unoptimized
              className="order-2 h-40 w-40 rounded-lg border border-line bg-white p-2 sm:order-none sm:h-[200px] sm:w-[200px]"
            />
          ) : null}

          <div className="order-1 flex w-full max-w-md flex-col gap-2 sm:order-none">
            <label htmlFor="pix-copy-paste" className="sr-only">
              Código Pix Copia e Cola
            </label>
            <textarea
              id="pix-copy-paste"
              readOnly
              rows={2}
              value={state.pixCopyPaste}
              className="w-full rounded-lg border border-line bg-white p-2 font-mono text-sm text-ink"
            />
            <Button variant="primary"
              size="lg"
              type="button"
              onClick={() => handleCopyPix(state.pixCopyPaste)}
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              {copied ? "Código copiado!" : "Copiar código Pix"}
            </Button>
            {copyFailed ? (
              <p role="alert" className="text-sm text-red-700">
                Não foi possível copiar automaticamente. O código está
                selecionado acima: copie manualmente.
              </p>
            ) : null}
          </div>

          <p className="text-sm text-ink-soft">
            Aguardando confirmação do pagamento... Verificamos automaticamente a
            cada 3 segundos.
          </p>

          {process.env.NODE_ENV !== "production" ? (
            <button
              type="button"
              disabled={simulatingDevPayment}
              onClick={() => {
                setSimulatingDevPayment(true);
                startTransition(async () => {
                  try {
                    const result = await simulateDevPixApprovalAction(
                      state.paymentId
                    );
                    if (result.status === "APPROVED") {
                      setPaymentApproved(true);
                      onPaymentApproved?.(state.planId);
                    }
                  } finally {
                    setSimulatingDevPayment(false);
                  }
                });
              }}
              className="rounded-lg border border-dashed border-emerald-600 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
            >
              {simulatingDevPayment
                ? "Simulando aprovação..."
                : "Simular pagamento aprovado (Dev)"}
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
