"use client";

import { startTransition, type Dispatch, type SetStateAction } from "react";
import type { UpdateStoryPatch } from "@/actions/story";
import type { OccasionConfig } from "@/occasions";
import type { CreatorStepId } from "../creator-steps";
import { ConversationalInterview } from "../conversational-interview";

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
  return (
    !showAllFields ? (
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
        className="flex flex-col gap-5 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-neutral-900">
            {occasion.fields.recipientNames.label}
          </h2>
          {mode === "create" ? (
            <button
              type="button"
              onClick={() => handleToggleAllFields(false)}
              className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100"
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
                  className="text-xs font-medium text-neutral-700"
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
                  className="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
                />
              </div>
            ))}
          </div>
        </div>

      {occasion.fields.creatorName ? (
        <div className="flex flex-col gap-1">
          <label
            htmlFor={creatorNameId}
            className="text-xs font-medium text-neutral-700"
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
            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
          />
        </div>
      ) : null}

      {occasion.counter.kind !== "none" ? (
        <div className="flex flex-col gap-1">
          <label
            htmlFor={counterDateId}
            className="text-xs font-medium text-neutral-700"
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
            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
          />
          {counterDateError ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {counterDateError}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-1">
        <label
          htmlFor={dedicationId}
          className="text-xs font-medium text-neutral-700"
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
          className="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label
            htmlFor={introId}
            className="text-xs font-medium text-neutral-700"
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
            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label
            htmlFor={epilogueId}
            className="text-xs font-medium text-neutral-700"
          >
            Epílogo (opcional)
          </label>
          <textarea
            id={epilogueId}
            rows={2}
            disabled={isFormDisabled}
            value={epilogue}
            onChange={(e) => setEpilogue(e.target.value)}
            onBlur={() =>
              persistPatch({ epilogue: epilogue.trim() || null })
            }
            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
          />
        </div>
      </div>

        <div className="flex items-center justify-between">
          {mode === "create" ? (
            <button
              type="button"
              onClick={() =>
                startTransition(() => setStep("plano"))
              }
              className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100"
            >
              Voltar
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => {
              if (counterDateRequired && !counterStartAt) {
                setCounterDateError("Preencha a data para continuar.");
                return;
              }
              setCounterDateError(null);
              startTransition(() => setStep("momentos"));
            }}
            className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800"
          >
            Continuar para Momentos
          </button>
        </div>
      </section>
    )
  );
}
