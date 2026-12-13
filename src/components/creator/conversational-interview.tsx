"use client";

import { ArrowLeft, ArrowRight, Eye, ListChecks, Sparkles } from "lucide-react";
import { startTransition, useEffect, useId, useRef, useState } from "react";
import type { InterviewField, Question } from "@/occasions";
import { Button } from "@/components/ui/button";

const FIELD_WRITING_GUIDE: Partial<
  Record<
    InterviewField,
    {
      badge: string;
      tip: string;
    }
  >
> = {
  intro: {
    badge: "Aparece na abertura da carta",
    tip: "Escreva uma frase completa para quem vai ler — a pergunta não aparece na carta final. Ex.: “Desde o dia em que você me beijou de repente, eu soube que nossa história seria diferente.”",
  },
  dedication: {
    badge: "Aparece como dedicatória principal",
    tip: "Fale diretamente com quem vai receber o presente — esse texto fica em destaque no centro da carta.",
  },
  epilogue: {
    badge: "Aparece no encerramento (clímax)",
    tip: "Escreva uma mensagem completa de fechamento — a pergunta não aparece na carta final. Ex.: “O que eu mais admiro em você é a calma com que transforma meus dias.”",
  },
};

export interface ConversationalInterviewProps {
  questions: Question[];
  answers: Record<string, string>;
  disabled?: boolean;
  onAnswerChange: (questionId: string, value: string) => void;
  onAnswerCommit?: (questionId: string, value: string) => void;
  onComplete?: () => void;
  onOpenMagicDraft?: () => void;
  onShowAllFields?: () => void;
}

/**
 * Guides story creation one question at a time with instant answer callbacks
 * for live preview mirroring and a direct shortcut to Magic Draft.
 */
export function ConversationalInterview({
  questions,
  answers,
  disabled = false,
  onAnswerChange,
  onAnswerCommit,
  onComplete,
  onOpenMagicDraft,
  onShowAllFields,
}: ConversationalInterviewProps) {
  const baseId = useId();
  const [currentIndex, setCurrentIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const shouldFocusOnStepChangeRef = useRef(false);

  const total = questions.length;
  const safeIndex = total > 0 ? Math.min(currentIndex, total - 1) : 0;
  const currentQuestion = questions[safeIndex];

  useEffect(() => {
    if (!shouldFocusOnStepChangeRef.current) return;
    shouldFocusOnStepChangeRef.current = false;
    inputRef.current?.focus();
  }, [safeIndex]);

  if (!currentQuestion) {
    return null;
  }

  const currentValue = answers[currentQuestion.id] ?? "";
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === total - 1;
  const isSingleLine =
    currentQuestion.inputType === "text" ||
    currentQuestion.inputType === "date";

  const inputId = `${baseId}-${currentQuestion.id}`;
  const helperId = `${inputId}-helper`;
  const shortcutHintId = `${inputId}-hint`;
  const describedBy = currentQuestion.helperText
    ? `${helperId} ${shortcutHintId}`
    : shortcutHintId;

  const progressPercent = Math.round(((safeIndex + 1) / total) * 100);
  const writingGuide = currentQuestion.field
    ? FIELD_WRITING_GUIDE[currentQuestion.field]
    : undefined;

  function goToStep(nextIndex: number) {
    if (!currentQuestion) return;
    onAnswerCommit?.(currentQuestion.id, currentValue);
    shouldFocusOnStepChangeRef.current = true;
    startTransition(() => {
      setCurrentIndex(nextIndex);
    });
  }

  function handleNextOrComplete() {
    if (!currentQuestion) return;
    onAnswerCommit?.(currentQuestion.id, currentValue);
    if (isLast) {
      startTransition(() => {
        onComplete?.();
      });
      return;
    }
    goToStep(safeIndex + 1);
  }

  function handlePrevious() {
    if (isFirst) return;
    goToStep(safeIndex - 1);
  }

  return (
    <section
      aria-label="Entrevista guiada"
      className="flex flex-col gap-5 rounded-2xl border border-line bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          aria-live="polite"
          className="text-xs font-semibold uppercase tracking-wider text-ink-soft"
        >
          Pergunta {safeIndex + 1} de {total}
        </p>

        {onShowAllFields ? (
          <button
            type="button"
            onClick={() => startTransition(() => onShowAllFields())}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-cream px-2.5 py-1 text-sm font-medium text-ink-soft transition hover:bg-cream"
          >
            <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
            Ver todos os campos
          </button>
        ) : null}
      </div>

      <div
        role="progressbar"
        aria-label="Progresso da entrevista"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={safeIndex + 1}
        className="h-1.5 w-full overflow-hidden rounded-full bg-cream"
      >
        <div
          className="h-full rounded-full bg-brand transition-all duration-200"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="flex flex-col gap-2">
        {writingGuide ? (
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-900">
            <Eye
              className="h-3 w-3 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <span>{writingGuide.badge}</span>
          </div>
        ) : null}

        <label
          htmlFor={inputId}
          className="text-lg font-semibold leading-snug text-ink"
        >
          {currentQuestion.prompt}
        </label>

        {writingGuide ? (
          <p className="rounded-lg border border-line bg-cream px-3 py-2 text-sm leading-relaxed text-ink-soft">
            {writingGuide.tip}
          </p>
        ) : null}

        {isSingleLine ? (
          <input
            ref={(el) => {
              inputRef.current = el;
            }}
            id={inputId}
            type={currentQuestion.inputType === "date" ? "date" : "text"}
            disabled={disabled}
            aria-required={currentQuestion.required}
            aria-describedby={describedBy}
            value={currentValue}
            placeholder={
              currentQuestion.inputType === "date"
                ? undefined
                : currentQuestion.placeholder
            }
            onChange={(e) => onAnswerChange(currentQuestion.id, e.target.value)}
            onBlur={() => onAnswerCommit?.(currentQuestion.id, currentValue)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleNextOrComplete();
              }
            }}
            className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
          />
        ) : (
          <textarea
            ref={(el) => {
              inputRef.current = el;
            }}
            id={inputId}
            rows={4}
            disabled={disabled}
            aria-required={currentQuestion.required}
            aria-describedby={describedBy}
            value={currentValue}
            placeholder={currentQuestion.placeholder}
            onChange={(e) => onAnswerChange(currentQuestion.id, e.target.value)}
            onBlur={() => onAnswerCommit?.(currentQuestion.id, currentValue)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                handleNextOrComplete();
              }
            }}
            className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
          />
        )}

        {currentQuestion.helperText ? (
          <p id={helperId} className="text-sm text-ink-soft">
            {currentQuestion.helperText}
          </p>
        ) : null}

        <p id={shortcutHintId} className="text-[11px] text-ink-soft">
          {isSingleLine
            ? "Dica: pressione Enter para avançar."
            : "Dica: pressione Ctrl+Enter (ou Cmd+Enter) para avançar."}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <button
          type="button"
          disabled={disabled || isFirst}
          onClick={handlePrevious}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium text-ink transition hover:bg-cream disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Anterior
        </button>

        <Button variant="primary"
          type="button"
          disabled={disabled}
          onClick={handleNextOrComplete}

        >
          {isLast
            ? onComplete
              ? "Continuar para Momentos"
              : "Concluir"
            : "Próxima"}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      {onOpenMagicDraft ? (
        <div className="flex items-center justify-center border-t border-dashed border-line pt-3">
          <button
            type="button"
            disabled={disabled}
            onClick={() => startTransition(() => onOpenMagicDraft())}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-sm font-semibold text-amber-950 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Sparkles
              className="h-3.5 w-3.5 text-amber-700"
              aria-hidden="true"
            />
            Prefiro gerar com Rascunho Mágico (60s)
          </button>
        </div>
      ) : null}
    </section>
  );
}
