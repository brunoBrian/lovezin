"use client";

import { CheckCircle2, Mail } from "lucide-react";
import {
  startTransition,
  useId,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { UpdateStoryPatch } from "@/actions/story";
import type { OccasionConfig } from "@/occasions";
import type { CreatorStepId } from "../creator-steps";
import { ConversationalInterview } from "../conversational-interview";
import { Button } from "@/components/ui/button";

export interface ParaQuemStepProps {
  showAllFields: boolean;
  occasion: OccasionConfig;
  interviewAnswers: Record<string, string>;
  isFormDisabled: boolean;
  handleInterviewAnswerChange: (questionId: string, value: string) => void;
  handleInterviewAnswerCommit: (questionId: string, value: string) => void;
  counterDateRequired: boolean;
  counterStartAt: string;
  setCounterDateError: Dispatch<SetStateAction<string | null>>;
  handleToggleAllFields: (nextShowAll: boolean) => void;
  setStep: Dispatch<SetStateAction<CreatorStepId>>;
  setMagicDraftOpen: Dispatch<SetStateAction<boolean>>;
  mode: "create" | "edit";
  maxRecipientNames: number;
  recipientNames: string[];
  handleRecipientChange: (index: number, value: string) => void;
  handleRecipientBlur: () => void;
  creatorNameId: string;
  creatorName: string;
  setCreatorName: Dispatch<SetStateAction<string>>;
  creatorEmail: string;
  setCreatorEmail: Dispatch<SetStateAction<string>>;
  marketingConsent: boolean;
  setMarketingConsent: Dispatch<SetStateAction<boolean>>;
  persistPatch: (patch: UpdateStoryPatch) => void;
  counterDateId: string;
  setCounterStartAt: Dispatch<SetStateAction<string>>;
  counterDateError: string | null;
  dedicationId: string;
  dedication: string;
  setDedication: Dispatch<SetStateAction<string>>;
  introId: string;
  intro: string;
  setIntro: Dispatch<SetStateAction<string>>;
  epilogueId: string;
  epilogue: string;
  setEpilogue: Dispatch<SetStateAction<string>>;
}

export const CONTINUE_TO_MOMENTOS_LABEL = "Continuar para Momentos";

/**
 * Avança de Para quem (visão "todos os campos") para Momentos, exigindo a
 * data do contador quando a ocasião pede. Usado pelo botão da etapa e pela
 * barra de ações no mobile.
 */
export function continueToMomentos({
  counterDateRequired,
  counterStartAt,
  setCounterDateError,
  setStep,
}: {
  counterDateRequired: boolean;
  counterStartAt: string;
  setCounterDateError: (error: string | null) => void;
  setStep: (step: CreatorStepId) => void;
}) {
  if (counterDateRequired && !counterStartAt) {
    setCounterDateError("Preencha a data para continuar.");
    return;
  }
  setCounterDateError(null);
  startTransition(() => setStep("momentos"));
}

export function ParaQuemStep({
  showAllFields,
  occasion,
  interviewAnswers,
  isFormDisabled,
  handleInterviewAnswerChange,
  handleInterviewAnswerCommit,
  counterDateRequired,
  counterStartAt,
  setCounterDateError,
  handleToggleAllFields,
  setStep,
  setMagicDraftOpen,
  mode,
  maxRecipientNames,
  recipientNames,
  handleRecipientChange,
  handleRecipientBlur,
  creatorNameId,
  creatorName,
  setCreatorName,
  creatorEmail,
  setCreatorEmail,
  marketingConsent,
  setMarketingConsent,
  persistPatch,
  counterDateId,
  setCounterStartAt,
  counterDateError,
  dedicationId,
  dedication,
  setDedication,
  introId,
  intro,
  setIntro,
  epilogueId,
  epilogue,
  setEpilogue,
}: ParaQuemStepProps) {
  const leadEmailId = useId();
  const leadConsentId = useId();
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSaved, setEmailSaved] = useState(
    () => Boolean(creatorEmail.trim())
  );

  function commitLeadEmail() {
    const trimmed = creatorEmail.trim().toLowerCase();
    if (!trimmed) {
      setEmailError(null);
      setEmailSaved(false);
      return;
    }
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
    if (!valid) {
      setEmailError("Informe um e-mail válido.");
      setEmailSaved(false);
      return;
    }
    setEmailError(null);
    setEmailSaved(true);
    persistPatch({ creatorEmail: trimmed });
  }

  const leadCaptureCard =
    mode === "create" ? (
      <section
        aria-label="Seu e-mail para salvar o rascunho"
        className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 shadow-xs sm:p-5"
      >
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cream text-brand">
            <Mail className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="flex-1">
            <label
              htmlFor={leadEmailId}
              className="block text-sm font-semibold text-ink"
            >
              Seu e-mail para salvar seu progresso
            </label>
            <p className="mt-0.5 text-xs text-ink-soft">
              Guardamos sua história automaticamente e enviamos o QR Code por
              aqui quando ficar pronta.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            id={leadEmailId}
            type="email"
            autoComplete="email"
            disabled={isFormDisabled}
            value={creatorEmail}
            onChange={(e) => {
              setCreatorEmail(e.target.value);
              setEmailError(null);
              if (emailSaved) setEmailSaved(false);
            }}
            onBlur={commitLeadEmail}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitLeadEmail();
              }
            }}
            placeholder="voce@exemplo.com"
            aria-invalid={emailError ? true : undefined}
            className="flex-1 rounded-xl border border-line bg-cream/40 px-3.5 py-2 text-sm text-ink outline-none transition focus:border-brand focus:bg-white focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
          />
          {emailSaved && creatorEmail.trim() ? (
            <span
              role="status"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Salvo
            </span>
          ) : null}
        </div>

        {emailError ? (
          <p role="alert" className="text-xs font-medium text-red-700">
            {emailError}
          </p>
        ) : null}

        <label
          htmlFor={leadConsentId}
          className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink-soft"
        >
          <input
            id={leadConsentId}
            type="checkbox"
            disabled={isFormDisabled}
            checked={marketingConsent}
            onChange={(e) => {
              const checked = e.target.checked;
              setMarketingConsent(checked);
              persistPatch({ marketingConsent: checked });
            }}
            className="h-3.5 w-3.5 rounded accent-brand"
          />
          <span>Quero receber lembretes e ofertas exclusivas do Recordarme</span>
        </label>
      </section>
    ) : null;

  return (
    <div className="flex flex-col gap-4">
      {leadCaptureCard}
      {!showAllFields ? (
      <ConversationalInterview
        questions={occasion.interview}
        answers={interviewAnswers}
        disabled={isFormDisabled}
        onAnswerChange={handleInterviewAnswerChange}
        onAnswerCommit={handleInterviewAnswerCommit}
        onComplete={() => {
          if (counterDateRequired && !counterStartAt) {
            setCounterDateError("Preencha a data para continuar.");
            handleToggleAllFields(true);
            return;
          }
          setCounterDateError(null);
          startTransition(() => setStep("momentos"));
        }}
        onOpenMagicDraft={() =>
          startTransition(() => setMagicDraftOpen(true))
        }
        onShowAllFields={() => handleToggleAllFields(true)}
      />
    ) : (
      <section
        aria-label="Para quem"
        className="flex flex-col gap-5 rounded-2xl border border-line bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
          tabIndex={-1}
          className="font-[family-name:var(--font-brand)] text-xl font-semibold text-ink focus:outline-none">
            {occasion.fields.recipientNames.label}
          </h2>
          {mode === "create" ? (
            <button
              type="button"
              onClick={() => handleToggleAllFields(false)}
              className="rounded-lg border border-line bg-cream px-2.5 py-1 text-sm font-medium text-ink-soft transition hover:bg-cream"
            >
              Voltar para perguntas guiadas
            </button>
          ) : null}
        </div>
        <div className="flex flex-col gap-3">
          <div
            className={`grid grid-cols-1 gap-3 ${
              maxRecipientNames > 1 ? "sm:grid-cols-2" : ""
            }`}
          >
            {Array.from(
              { length: maxRecipientNames },
              (_, idx) => recipientNames[idx] ?? ""
            ).map((name, idx) => (
              <div key={idx} className="flex flex-col gap-1">
                <label
                  htmlFor={`recipient-name-${idx}`}
                  className="text-sm font-medium text-ink-soft"
                >
                  {maxRecipientNames === 1
                    ? occasion.fields.recipientNames.label
                    : `Nome ${idx + 1}`}
                </label>
                <input
                  id={`recipient-name-${idx}`}
                  type="text"
                  disabled={isFormDisabled}
                  value={name}
                  onChange={(e) =>
                    handleRecipientChange(idx, e.target.value)
                  }
                  onBlur={handleRecipientBlur}
                  placeholder={
                    maxRecipientNames === 1
                      ? (occasion.interview.find(
                          (q) => q.field === "recipientNames"
                        )?.placeholder ?? "Ex.: Maria")
                      : idx === 0
                        ? "Ex.: Ana"
                        : "Ex.: Lucas"
                  }
                  className="rounded-lg border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
                />
              </div>
            ))}
          </div>
        </div>

      {occasion.fields.creatorName ? (
        <div className="flex flex-col gap-1">
          <label
            htmlFor={creatorNameId}
            className="text-sm font-medium text-ink-soft"
          >
            {occasion.copy.creatorLabel}
          </label>
          <input
            id={creatorNameId}
            type="text"
            disabled={isFormDisabled}
            value={creatorName}
            onChange={(e) => setCreatorName(e.target.value)}
            onBlur={() =>
              persistPatch({
                creatorName: creatorName.trim() || null,
              })
            }
            placeholder="Seu nome"
            className="rounded-lg border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
          />
        </div>
      ) : null}

      {occasion.counter.kind !== "none" ? (
        <div className="flex flex-col gap-1">
          <label
            htmlFor={counterDateId}
            className="text-sm font-medium text-ink-soft"
          >
            {occasion.fields.counterDateLabel ?? occasion.counter.label}
          </label>
          <input
            id={counterDateId}
            type="date"
            required
            disabled={isFormDisabled}
            value={counterStartAt}
            aria-invalid={counterDateError ? true : undefined}
            onChange={(e) => {
              const val = e.target.value;
              setCounterStartAt(val);
              if (val) setCounterDateError(null);
              persistPatch({
                counterStartAt: val
                  ? new Date(`${val}T00:00:00Z`).toISOString()
                  : null,
              });
            }}
            className="rounded-lg border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
          />
          {counterDateError ? (
            <p role="alert" className="text-sm font-medium text-red-700">
              {counterDateError}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-1">
        <label
          htmlFor={dedicationId}
          className="text-sm font-medium text-ink-soft"
        >
          Dedicatória
        </label>
        <textarea
          id={dedicationId}
          rows={4}
          disabled={isFormDisabled}
          value={dedication}
          onChange={(e) => setDedication(e.target.value)}
          onBlur={() => persistPatch({ dedication })}
          placeholder={occasion.copy.dedicationPlaceholder}
          className="rounded-lg border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
        />
      </div>

      <div className="grid grid-cols-1 gap-3">
        <div className="flex flex-col gap-1">
          <label
            htmlFor={introId}
            className="text-sm font-medium text-ink-soft"
          >
            Introdução (opcional)
          </label>
          <textarea
            id={introId}
            rows={2}
            disabled={isFormDisabled}
            value={intro}
            onChange={(e) => setIntro(e.target.value)}
            onBlur={() =>
              persistPatch({ intro: intro.trim() || null })
            }
            className="rounded-lg border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label
            htmlFor={epilogueId}
            className="text-sm font-medium text-ink-soft"
          >
            Encerramento / Carta final (opcional)
          </label>
          <textarea
            id={epilogueId}
            rows={3}
            disabled={isFormDisabled}
            value={epilogue}
            onChange={(e) => setEpilogue(e.target.value)}
            onBlur={() =>
              persistPatch({ epilogue: epilogue.trim() || null })
            }
            className="rounded-lg border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
          />
        </div>
      </div>

        {/* No mobile a MobileActionBar assume este botão. */}
        <div className="hidden items-center justify-between lg:flex">
          <span />
          <Button variant="primary"
            type="button"
            onClick={() =>
              continueToMomentos({
                counterDateRequired,
                counterStartAt,
                setCounterDateError,
                setStep,
              })
            }
          >
            {CONTINUE_TO_MOMENTOS_LABEL}
          </Button>
        </div>
      </section>
      )}
    </div>
  );
}
