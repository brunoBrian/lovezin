"use client";

import Image from "next/image";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Copy, ExternalLink } from "lucide-react";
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
import { trackFunnelEvent } from "@/lib/analytics/events";
import {
  getUpgradePriceCents,
  PLAN_ORDER,
  PLAN_RANK,
  PLANS,
  type PlanExcess,
  type PlanId,
} from "@/lib/plans";
import { formatReaisCompact } from "./theme-picker";

export interface CheckoutPanelProps {
  storyId: string;
  shortCode: string;
  initialEmail?: string | null;
  initialPlanId?: PlanId;
  currentPaidPlanId?: PlanId | null;
  promoCode?: string | null;
  /** When provided on create flow, shows a compact selected-plan summary with a button back to Step 1. */
  onChangePlan?: () => void;
  onRemoveExcessItems?: () => void;
  onPaymentApproved?: (planId: PlanId) => void;
}

const INITIAL_CHECKOUT_STATE: CheckoutState = { status: "idle" };

function describeExcess(item: PlanExcess, planId: PlanId): string {
  const planName = PLANS[planId].name;
  switch (item.kind) {
    case "MOMENTS":
      return `Sua história tem ${item.current} momentos (o plano ${planName} permite até ${item.limit}).`;
    case "PHOTOS":
      return `Sua história tem ${item.current} fotos (o plano ${planName} permite até ${item.limit}).`;
    case "THEME":
      return `O tema escolhido não está incluído no plano ${planName}.`;
    case "MUSIC":
      return `A música de fundo não está disponível no plano ${planName}.`;
    case "AUDIO_VIDEO":
      return `Momentos em áudio ou vídeo exigem o plano Inesquecível.`;
    case "SEALED":
      return `Momentos selados exigem o plano Inesquecível.`;
  }
}

function getRecommendedPlan(excess: PlanExcess[]): PlanId {
  let highest: PlanId = "completo";
  for (const item of excess) {
    if (
      item.requiredPlan &&
      PLAN_RANK[item.requiredPlan] > PLAN_RANK[highest]
    ) {
      highest = item.requiredPlan;
    }
  }
  return highest;
}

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
  onChangePlan,
  onRemoveExcessItems,
  onPaymentApproved,
}: CheckoutPanelProps) {
  const emailInputId = useId();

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
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [paymentApproved, setPaymentApproved] = useState(false);
  const [simulatingDevPayment, setSimulatingDevPayment] = useState(false);

  const [state, dispatch, isPending] = useActionState<CheckoutState, FormData>(
    createCheckoutPixAction,
    INITIAL_CHECKOUT_STATE
  );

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
          <CheckCircle2
            className="h-6 w-6 text-emerald-700"
            aria-hidden="true"
          />
          <h3 className="text-lg font-semibold">
            Pagamento confirmado! Sua história está no ar.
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

  const recommendedPlan =
    state.status === "excess" ? getRecommendedPlan(state.excess) : null;

  const showCompactPlanSummary = Boolean(onChangePlan) && !currentPaidPlanId;
  const activePlanDef = PLANS[selectedPlan];

  return (
    <section
      aria-label={
        currentPaidPlanId ? "Upgrade de plano via Pix" : "Finalizar via Pix"
      }
      className="flex flex-col gap-5 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div>
        <h3 className="text-lg font-semibold text-neutral-900">
          {currentPaidPlanId
            ? "Faça upgrade do seu plano"
            : showCompactPlanSummary
              ? "Finalize e publique sua história"
              : "Escolha o plano e publique sua história"}
        </h3>
        <p className="mt-1 text-sm text-neutral-600">
          Pagamento único via Pix. Liberação imediata com QR Code para
          presentear.
        </p>
        {promoCode ? (
          <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
            Cupom {promoCode.toUpperCase()} aplicado — R$ 0,01
          </p>
        ) : null}
      </div>

      <form action={dispatch} className="flex flex-col gap-4">
        <input type="hidden" name="storyId" value={storyId} />
        {promoCode ? <input type="hidden" name="promoCode" value={promoCode} /> : null}

        {showCompactPlanSummary ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
            <input type="hidden" name="planId" value={selectedPlan} />
            <div className="flex flex-col gap-1">
              <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">
                Plano selecionado
              </p>
              <div className="flex items-baseline gap-2">
                <span className="text-base font-bold text-neutral-900">
                  {activePlanDef.name}
                </span>
                <span className="text-sm font-semibold text-neutral-700">
                  {formatPriceCents(activePlanDef.priceCents)}
                </span>
              </div>
              <p className="text-xs text-neutral-600">
                {activePlanDef.maxMoments === null
                  ? "Momentos ilimitados"
                  : `Até ${activePlanDef.maxMoments} momentos`}{" "}
                · Até {activePlanDef.maxPhotos} fotos ·{" "}
                {activePlanDef.editWindowDays === null
                  ? "Edição para sempre"
                  : `Edição por ${activePlanDef.editWindowDays} dias`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => startTransition(() => onChangePlan?.())}
              className="rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 transition hover:bg-neutral-100"
            >
              Alterar plano
            </button>
          </div>
        ) : (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-neutral-800">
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
                      ? "border-neutral-900 bg-neutral-50 ring-2 ring-neutral-900"
                      : "border-neutral-200 bg-white hover:border-neutral-400"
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
                        onChange={() => {
                          trackFunnelEvent("plan_selected", { planId });
                          startTransition(() => setSelectedPlan(planId));
                        }}
                        className="h-4 w-4 accent-neutral-900"
                      />
                      <span className="text-sm font-semibold text-neutral-900">
                        {plan.name}
                      </span>
                    </div>
                    {plan.highlighted ? (
                      <span className="rounded-full bg-neutral-900 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                        Mais escolhido
                      </span>
                    ) : null}
                  </div>

                  <p className="text-lg font-bold text-neutral-900">
                    {currentPaidPlanId && !isDisabledPlan
                      ? `+${formatReaisCompact(priceCents)}`
                      : formatPriceCents(priceCents)}
                  </p>

                  <ul className="flex flex-col gap-1 text-xs text-neutral-600">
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
        )}

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={emailInputId}
            className="text-sm font-medium text-neutral-800"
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
            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center justify-center rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50"
        >
          {isPending ? "Gerando Pix..." : "Gerar Pix"}
        </button>
      </form>

      {state.status === "excess" && recommendedPlan ? (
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
              <ul className="list-disc space-y-1 pl-5 text-xs">
                {state.excess.map((item) => (
                  <li key={item.kind}>
                    {describeExcess(item, state.planId)}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                startTransition(() => setSelectedPlan(recommendedPlan))
              }
              className="rounded-lg bg-amber-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800"
            >
              Trocar para {PLANS[recommendedPlan].name}
            </button>
            <button
              type="button"
              onClick={() =>
                startTransition(() => {
                  onRemoveExcessItems?.();
                })
              }
              className="rounded-lg border border-amber-800 bg-white px-3.5 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100"
            >
              Remover itens
            </button>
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
          className="flex flex-col items-center gap-4 rounded-xl border border-neutral-200 bg-neutral-50 p-5 text-center"
        >
          <p className="text-sm font-semibold text-neutral-900">
            Escaneie o QR Code ou copie o código Pix ({formatPriceCents(state.amountCents)})
          </p>
          <p className="-mt-2 text-xs text-neutral-600 sm:hidden">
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
              className="order-2 h-40 w-40 rounded-lg border border-neutral-200 bg-white p-2 sm:order-none sm:h-[200px] sm:w-[200px]"
            />
          ) : state.pixQrCode ? (
            <Image
              src={`data:image/png;base64,${state.pixQrCode}`}
              alt="QR Code Pix para pagamento"
              width={200}
              height={200}
              unoptimized
              className="order-2 h-40 w-40 rounded-lg border border-neutral-200 bg-white p-2 sm:order-none sm:h-[200px] sm:w-[200px]"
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
              className="w-full rounded-lg border border-neutral-300 bg-white p-2 font-mono text-xs text-neutral-800"
            />
            <button
              type="button"
              onClick={() => handleCopyPix(state.pixCopyPaste)}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-neutral-900 px-4 py-3 text-sm font-semibold text-white hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              {copied ? "Código copiado!" : "Copiar código Pix"}
            </button>
            {copyFailed ? (
              <p role="alert" className="text-xs text-red-700">
                Não foi possível copiar automaticamente. O código está
                selecionado acima: copie manualmente.
              </p>
            ) : null}
          </div>

          <p className="text-xs text-neutral-600">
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
              className="rounded-lg border border-dashed border-emerald-600 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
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
