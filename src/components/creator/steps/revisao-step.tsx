"use client";

import Link from "next/link";
import {
  CalendarClock,
  Check,
  ChevronDown,
  ExternalLink,
  KeyRound,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  startTransition,
  useId,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { spellCheckStoryAction } from "@/actions/ai";
import { deleteStoryAction } from "@/actions/story";
import type { StoryViewPhoto } from "@/components/story/story-view";
import { UpgradeNotice } from "@/components/creator/upgrade-notice";
import { Button } from "@/components/ui/button";
import type {
  PlanExcess,
  PlanId,
  StoryPlanCheckInput,
} from "@/lib/plans";
import { CheckoutPanel } from "../checkout-panel";
import { PlanExcessBanner } from "../plan-excess-banner";
import type { CreatorStepId, MomentosSubStep } from "../creator-steps";
import type { CreatorMoment } from "../moments-editor";
import type { CreatorStoryData } from "../story-creator-shell";

function DeleteStorySection({ storyId }: { storyId: string }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    const result = await deleteStoryAction(storyId);
    if (result.ok) {
      window.location.href = "/";
    } else {
      setError(result.error);
      setDeleting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-red-200 bg-red-50 p-5 sm:p-6">
      <div className="flex items-start gap-2.5">
        <Trash2
          className="mt-0.5 h-5 w-5 shrink-0 text-red-700"
          aria-hidden="true"
        />
        <div>
          <h2 className="text-sm font-semibold text-red-900">
            Apagar minha história (LGPD)
          </h2>
          <p className="mt-0.5 text-xs text-red-800">
            Remove permanentemente todos os dados: textos, fotos, áudios,
            pagamentos e o link publicado. Esta ação não pode ser desfeita.
          </p>
        </div>
      </div>

      {!confirmOpen ? (
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="mt-3 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
        >
          Quero apagar minha história
        </button>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          <p className="text-xs font-semibold text-red-900">
            Tem certeza? Todos os dados serão apagados permanentemente.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
            >
              {deleting ? "Apagando..." : "Confirmar exclusão"}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => setConfirmOpen(false)}
              className="rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              Cancelar
            </button>
          </div>
          {error ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {error}
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}

export interface RevisaoStepProps {
  dedication: string;
  moments: CreatorMoment[];
  galleryPhotos: StoryViewPhoto[];
  setStep: Dispatch<SetStateAction<CreatorStepId>>;
  goToPlans: () => void;
  storyId: string | null;
  spellCheckStatus: "idle" | "running" | "done" | "error";
  setSpellCheckStatus: Dispatch<SetStateAction<"idle" | "running" | "done" | "error">>;
  isFormDisabled: boolean;
  setDedication: Dispatch<SetStateAction<string>>;
  setIntro: Dispatch<SetStateAction<string>>;
  setEpilogue: Dispatch<SetStateAction<string>>;
  setMoments: Dispatch<SetStateAction<CreatorMoment[]>>;
  openAtId: string;
  openAtInput: string;
  handleOpenAtChange: (value: string) => void;
  openAtError: string | null;
  handleClearOpenAt: () => void;
  surprisePinId: string;
  surpriseLocked: boolean;
  handleRequestUpgrade: (targetPlan: PlanId) => void;
  mode: "create" | "edit";
  hasSurprisePin: boolean;
  pinInput: string;
  setPinInput: Dispatch<SetStateAction<string>>;
  setPinError: Dispatch<SetStateAction<string | null>>;
  pinError: string | null;
  handleSavePin: () => void;
  handleClearPin: () => void;
  pinStatus: string | null;
  paidPlanId: PlanId | null;
  shortCode: string;
  initialStory: CreatorStoryData | null;
  checkoutTargetPlan: PlanId;
  promoCode: string | null | undefined;
  handlePaymentApproved: (newPlanId: PlanId) => void;
  setShowAllFields: Dispatch<SetStateAction<boolean>>;
  /** Vai para uma etapa (e sub-etapa de Momentos), mesmo helper do shell. */
  goToStep: (step: CreatorStepId, subStep?: MomentosSubStep) => void;
  planCheckInput: StoryPlanCheckInput;
  onPlanApplied: (planId: PlanId) => void;
  onAdjust: (planId: PlanId, excesses: PlanExcess[]) => void;
  /** Plano em vigor e o que dele excede (mesma fonte que o bloqueio do Pix). */
  effectivePlanId: PlanId;
  planExcesses: PlanExcess[];
}

export function RevisaoStep({
  dedication,
  moments,
  galleryPhotos,
  setStep,
  goToPlans,
  storyId,
  spellCheckStatus,
  setSpellCheckStatus,
  isFormDisabled,
  setDedication,
  setIntro,
  setEpilogue,
  setMoments,
  openAtId,
  openAtInput,
  handleOpenAtChange,
  openAtError,
  handleClearOpenAt,
  surprisePinId,
  surpriseLocked,
  handleRequestUpgrade,
  mode,
  hasSurprisePin,
  pinInput,
  setPinInput,
  setPinError,
  pinError,
  handleSavePin,
  handleClearPin,
  pinStatus,
  paidPlanId,
  shortCode,
  initialStory,
  checkoutTargetPlan,
  promoCode,
  handlePaymentApproved,
  setShowAllFields,
  goToStep,
  planCheckInput,
  onPlanApplied,
  onAdjust,
  effectivePlanId,
  planExcesses,
}: RevisaoStepProps) {
  const plansHeadingId = useId();
  // Aberto por padrão só se já há agendamento ou PIN; depois disso o
  // controle é da pessoa (não fecha sozinho ao limpar um campo).
  const [deliveryInitiallyOpen] = useState(
    () => Boolean(openAtInput) || hasSurprisePin
  );

  return (
    <div className="flex flex-col gap-5">
      {(() => {
        const checks: {
          label: string;
          done: boolean;
          step: CreatorStepId;
          subStep?: MomentosSubStep;
        }[] = [
          {
            label: "Dedicatória",
            done: Boolean(dedication.trim()),
            step: "para-quem",
          },
          {
            label: "Pelo menos 1 momento",
            done: moments.length > 0,
            step: "momentos",
            subStep: "linha-do-tempo",
          },
          {
            label: "Fotos nos momentos",
            done:
              moments.length === 0 ||
              moments.some((m) => m.photoUrl),
            step: "momentos",
            subStep: "linha-do-tempo",
          },
          {
            label: "Fotos na galeria",
            done: galleryPhotos.length > 0,
            step: "momentos",
            subStep: "galeria",
          },
        ];
        const incomplete = checks.filter((c) => !c.done);
        if (incomplete.length === 0) return null;
        return (
          <section
            aria-label="Checklist de conteúdo"
            className="rounded-2xl border border-amber-300 bg-amber-50 p-5 shadow-xs sm:p-6"
          >
            <h2 className="text-sm font-semibold text-amber-900">
              Sua história pode ficar ainda melhor
            </h2>
            <ul className="mt-2 flex flex-col gap-1.5">
              {checks.map((item) => (
                <li
                  key={item.label}
                  className="flex items-center gap-2 text-xs"
                >
                  {item.done ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-amber-400 text-[10px] text-amber-600">!</span>
                  )}
                  <span className={item.done ? "text-neutral-500 line-through" : "text-amber-900 font-medium"}>
                    {item.label}
                  </span>
                  {!item.done ? (
                    <button
                      type="button"
                      onClick={() => goToStep(item.step, item.subStep)}
                      className="ml-auto text-[11px] font-medium text-amber-800 underline underline-offset-2 hover:text-amber-700"
                    >
                      Completar
                      <span className="sr-only">: {item.label}</span>
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        );
      })()}

      {mode === "edit" && paidPlanId === "inesquecivel" ? (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-sm text-emerald-950">
          <p className="font-semibold">
            Sua história está no plano máximo (Inesquecível) com edição
            eterna.
          </p>
          {shortCode ? (
            <Link
              href={`/h/${shortCode}`}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Ver página publicada
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : null}
        </section>
      ) : (
        <section
          id="planos"
          aria-labelledby={plansHeadingId}
          className="flex scroll-mt-6 flex-col gap-3"
        >
          <h2
            id={plansHeadingId}
            className="text-xl font-semibold text-ink"
            style={{ fontFamily: "var(--font-display-classico)" }}
          >
            {mode === "edit" ? "Seu plano" : "Escolha seu plano"}
          </h2>
          <PlanExcessBanner
            planId={effectivePlanId}
            excesses={planExcesses}
            onSeePlans={goToPlans}
          />
          {storyId ? (
            <CheckoutPanel
              storyId={storyId}
              shortCode={shortCode}
              initialEmail={initialStory?.creatorEmail ?? ""}
              initialPlanId={checkoutTargetPlan}
              currentPaidPlanId={mode === "edit" ? paidPlanId : null}
              promoCode={promoCode}
              planCheckInput={planCheckInput}
              onPlanApplied={onPlanApplied}
              onAdjust={onAdjust}
              onPaymentApproved={handlePaymentApproved}
            />
          ) : (
            <p role="status" className="text-sm text-ink-soft">
              Preparando sua história para o pagamento...
            </p>
          )}
        </section>
      )}

      <details
        open={deliveryInitiallyOpen}
        className="group rounded-2xl border border-line bg-white shadow-xs"
      >
        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-2xl px-5 py-3 text-base font-semibold text-ink sm:px-6">
          <span>Opções de entrega</span>
          <ChevronDown
            className="h-4 w-4 shrink-0 text-ink-soft transition group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div className="flex flex-col gap-4 px-3 pb-3 sm:px-4 sm:pb-4">
      <section
        aria-label="Entrega agendada"
        className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex items-start gap-2.5">
          <CalendarClock
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-base font-semibold text-neutral-900">
              Agendar abertura (opcional)
            </h2>
            <p className="mt-0.5 text-xs text-neutral-600">
              Escolha uma data e hora futura para liberar a história.
              Até lá, quem abrir o link verá uma contagem regressiva — e
              enviaremos um lembrete por e-mail para você na hora da
              abertura.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex flex-1 flex-col gap-1">
            <label
              htmlFor={openAtId}
              className="text-xs font-medium text-neutral-700"
            >
              Data e hora de abertura
            </label>
            <input
              id={openAtId}
              type="datetime-local"
              disabled={isFormDisabled}
              value={openAtInput}
              onChange={(e) => handleOpenAtChange(e.target.value)}
              aria-invalid={openAtError ? true : undefined}
              className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
            />
          </div>
          {openAtInput ? (
            <button
              type="button"
              disabled={isFormDisabled}
              onClick={handleClearOpenAt}
              className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
            >
              Remover agendamento
            </button>
          ) : null}
        </div>

        {openAtError ? (
          <p role="alert" className="text-xs font-medium text-red-700">
            {openAtError}
          </p>
        ) : null}
      </section>

      <section
        aria-label="Proteção por PIN"
        className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex items-start gap-2.5">
          <KeyRound
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-base font-semibold text-neutral-900">
              Proteger com PIN (opcional)
            </h2>
            <p className="mt-0.5 text-xs text-neutral-600">
              Defina um código numérico de 4 a 6 dígitos para abrir o
              presente. Apenas quem tiver o PIN poderá ver a história.
            </p>
          </div>
        </div>

        {surpriseLocked ? (
          <UpgradeNotice
            currentPlanId={checkoutTargetPlan}
            feature="Modo Surpresa e PIN"
            requiredPlanId="completo"
            description="Modo Surpresa e proteção por PIN fazem parte dos planos Completo e Inesquecível."
            onSeePlans={goToPlans}
            action={
              <Button
                variant="secondary"
                onClick={() => handleRequestUpgrade("completo")}
              >
                {mode === "edit" ? "Fazer upgrade" : "Trocar para Completo"}
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-2">
            {hasSurprisePin ? (
              <p className="text-xs font-medium text-emerald-700">
                Esta história está protegida por PIN. Digite um novo
                código abaixo para alterar ou remova o PIN atual.
              </p>
            ) : null}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex flex-1 flex-col gap-1">
                <label
                  htmlFor={surprisePinId}
                  className="text-xs font-medium text-neutral-700"
                >
                  PIN numérico (4 a 6 dígitos)
                </label>
                <input
                  id={surprisePinId}
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4,6}"
                  maxLength={6}
                  autoComplete="off"
                  disabled={isFormDisabled}
                  value={pinInput}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                    setPinInput(digits);
                    setPinError(null);
                  }}
                  placeholder="Ex.: 1406"
                  aria-invalid={pinError ? true : undefined}
                  className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
                />
              </div>
              <button
                type="button"
                disabled={isFormDisabled || !pinInput.trim()}
                onClick={handleSavePin}
                className="rounded-lg bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
              >
                Salvar PIN
              </button>
              {hasSurprisePin ? (
                <button
                  type="button"
                  disabled={isFormDisabled}
                  onClick={handleClearPin}
                  className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
                >
                  Remover PIN
                </button>
              ) : null}
            </div>
            {pinError ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {pinError}
              </p>
            ) : null}
            {pinStatus ? (
              <p role="status" className="text-xs font-medium text-emerald-700">
                {pinStatus}
              </p>
            ) : null}
          </div>
        )}
      </section>

        </div>
      </details>

      {storyId ? (
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={spellCheckStatus === "running" || isFormDisabled}
            onClick={() => {
              setSpellCheckStatus("running");
              startTransition(async () => {
                try {
                  const result = await spellCheckStoryAction(storyId);
                  if (result.status === "success") {
                    setDedication(result.dedication);
                    setIntro(result.intro);
                    setEpilogue(result.epilogue);
                    setMoments((prev) =>
                      prev.map((m) => {
                        const corrected = result.moments.find(
                          (c) => c.id === m.id
                        );
                        return corrected
                          ? { ...m, title: corrected.title, text: corrected.text }
                          : m;
                      })
                    );
                    setSpellCheckStatus("done");
                  } else {
                    setSpellCheckStatus("error");
                  }
                } catch {
                  setSpellCheckStatus("error");
                }
              });
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {spellCheckStatus === "running"
              ? "Corrigindo..."
              : spellCheckStatus === "done"
                ? "Ortografia corrigida"
                : "Corrigir ortografia"}
          </button>
          {spellCheckStatus === "done" ? (
            <span className="text-xs text-emerald-700">Pronto!</span>
          ) : spellCheckStatus === "error" ? (
            <span className="text-xs text-red-700">Indisponível</span>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* No mobile o Voltar fica na MobileActionBar. */}
        <button
          type="button"
          onClick={() => startTransition(() => setStep("aparencia"))}
          className="hidden rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100 lg:inline-flex"
        >
          Voltar para Aparência
        </button>
        <button
          type="button"
          onClick={() => {
            startTransition(() => {
              setShowAllFields(true);
              setStep("para-quem");
            });
          }}
          className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100"
        >
          Editar todos os campos
        </button>
      </div>

      {storyId ? (
        <footer className="mt-4 border-t border-line pt-6">
          <DeleteStorySection storyId={storyId} />
        </footer>
      ) : null}
    </div>
  );
}
