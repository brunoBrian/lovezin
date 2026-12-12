"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Sparkles, X } from "lucide-react";
import {
  startTransition,
  useCallback,
  useId,
  useRef,
  useState,
} from "react";
import {
  persistMagicDraftAction,
  type GeneratedDraftMoment,
} from "@/actions/ai";
import type { Question, Tone } from "@/occasions";

export interface MagicDraftResultPayload {
  intro: string;
  epilogue: string;
  moments: GeneratedDraftMoment[];
}

export interface MagicDraftExistingAnswers {
  intro?: string;
  epilogue?: string;
  dedication?: string;
  recipientNames?: string[];
}

export interface MagicDraftModalProps {
  storyId: string;
  questions: Question[];
  tones: Tone[];
  /** Answers already provided in the "Para quem" step so overlapping questions can be skipped. */
  existingAnswers?: MagicDraftExistingAnswers;
  disabled?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  showTrigger?: boolean;
  onDraftGenerated: (payload: MagicDraftResultPayload) => void;
}

type ModalStatus =
  | { step: "idle" }
  | { step: "generating" }
  | { step: "persisting" }
  | { step: "error"; message: string }
  | { step: "quota_exceeded"; message: string }
  | { step: "unavailable"; message: string };

interface StreamDoneEvent {
  status: "done";
  data: {
    intro: string;
    epilogue: string;
    moments: Array<{ title: string; text: string; date: string | null }>;
  };
  tone: string;
  remaining: number;
}

async function readMagicDraftStream(
  response: Response
): Promise<StreamDoneEvent | { status: "error" | "unavailable" | "quota_exceeded"; message: string; reason?: string }> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: StreamDoneEvent | { status: "error" | "unavailable" | "quota_exceeded"; message: string; reason?: string } | null = null;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop()!;

    for (const event of events) {
      const dataLine = event
        .split("\n")
        .find((line) => line.startsWith("data: "));
      if (!dataLine) continue;

      try {
        const parsed = JSON.parse(dataLine.slice(6)) as Record<string, unknown>;
        if (
          parsed.status === "done" ||
          parsed.status === "error" ||
          parsed.status === "unavailable" ||
          parsed.status === "quota_exceeded"
        ) {
          result = parsed as StreamDoneEvent | { status: "error" | "unavailable" | "quota_exceeded"; message: string };
        }
      } catch {
        // Ignore malformed events
      }
    }
  }

  return (
    result ?? {
      status: "error",
      message: "Não foi possível gerar o rascunho mágico. Tente novamente.",
    }
  );
}

function isRedundantWithPreviousStep(
  question: Question,
  index: number,
  existing?: MagicDraftExistingAnswers
): boolean {
  if (!existing) return false;
  const hasIntro = Boolean(existing.intro?.trim());
  const hasEpilogue = Boolean(existing.epilogue?.trim());
  const idLower = question.id.toLowerCase();
  const promptLower = question.prompt.toLowerCase();

  // First question usually overlaps with the opening memory already answered in "Para quem"
  if (hasIntro && index === 0) {
    return true;
  }

  // Questions about what you admire/love daily overlap with the epilogue question
  if (
    hasEpilogue &&
    (idLower.includes("admire") ||
      idLower.includes("love") ||
      promptLower.includes("mais admira") ||
      promptLower.includes("mais ama no jeito"))
  ) {
    return true;
  }

  return false;
}

export function MagicDraftModal({
  storyId,
  questions,
  tones,
  existingAnswers,
  disabled = false,
  open,
  onOpenChange,
  showTrigger = true,
  onDraftGenerated,
}: MagicDraftModalProps) {
  const toneSelectId = useId();
  const baseQuestionId = useId();
  const [internalOpen, setInternalOpen] = useState(false);
  const [selectedToneId, setSelectedToneId] = useState<string>(
    tones[0]?.id ?? ""
  );
  const [status, setStatus] = useState<ModalStatus>({ step: "idle" });
  const abortRef = useRef<AbortController | null>(null);

  const isPending =
    status.step === "generating" || status.step === "persisting";

  const isControlled = open !== undefined;
  const isOpen = isControlled ? open : internalOpen;

  function setModalOpen(nextOpen: boolean) {
    if (!isControlled) {
      setInternalOpen(nextOpen);
    }
    onOpenChange?.(nextOpen);
  }

  const visibleQuestions = questions.filter(
    (q, idx) => !isRedundantWithPreviousStep(q, idx, existingAnswers)
  );
  const effectiveQuestions =
    visibleQuestions.length > 0 ? visibleQuestions : questions;
  const skippedCount = questions.length - effectiveQuestions.length;

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();

      const formData = new FormData(e.currentTarget);
      const answers: Array<{ questionId: string; answer: string }> = [];

      // Carry forward context already answered in "Para quem"
      if (existingAnswers?.intro?.trim()) {
        answers.push({
          questionId: "previous-intro",
          answer: existingAnswers.intro.trim(),
        });
      }
      if (existingAnswers?.epilogue?.trim()) {
        answers.push({
          questionId: "previous-epilogue",
          answer: existingAnswers.epilogue.trim(),
        });
      }
      if (existingAnswers?.dedication?.trim()) {
        answers.push({
          questionId: "previous-dedication",
          answer: existingAnswers.dedication.trim(),
        });
      }

      for (const question of effectiveQuestions) {
        const raw = formData.get(`answer_${question.id}`);
        const answer = typeof raw === "string" ? raw.trim() : "";
        if (answer.length > 0) {
          answers.push({ questionId: question.id, answer });
        }
      }

      setStatus({ step: "generating" });
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        // 1. Stream AI generation via API route
        const response = await fetch("/api/magic-draft", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            storyId,
            toneId: selectedToneId || undefined,
            answers,
          }),
          signal: controller.signal,
        });

        // Non-streaming error responses (auth, validation, quota)
        if (!response.ok) {
          try {
            const errorBody = (await response.json()) as Record<
              string,
              unknown
            >;
            const msg =
              typeof errorBody.message === "string"
                ? errorBody.message
                : "Erro ao gerar rascunho.";
            if (errorBody.status === "quota_exceeded") {
              setStatus({ step: "quota_exceeded", message: msg });
            } else if (errorBody.status === "unavailable") {
              setStatus({ step: "unavailable", message: msg });
            } else {
              setStatus({ step: "error", message: msg });
            }
          } catch {
            setStatus({
              step: "error",
              message: "Erro ao gerar rascunho. Tente novamente.",
            });
          }
          return;
        }

        // 2. Read streaming response
        const streamResult = await readMagicDraftStream(response);

        if (streamResult.status !== "done") {
          const msg =
            typeof streamResult.message === "string"
              ? streamResult.message
              : "Erro ao gerar rascunho.";
          if (streamResult.status === "quota_exceeded") {
            setStatus({ step: "quota_exceeded", message: msg });
          } else if (streamResult.status === "unavailable") {
            setStatus({ step: "unavailable", message: msg });
          } else {
            setStatus({ step: "error", message: msg });
          }
          return;
        }

        // 3. Persist to DB
        setStatus({ step: "persisting" });

        const persistResult = await persistMagicDraftAction(storyId, {
          intro: streamResult.data.intro,
          epilogue: streamResult.data.epilogue,
          moments: streamResult.data.moments,
        });

        if (!persistResult.ok) {
          setStatus({
            step: "error",
            message: persistResult.error,
          });
          return;
        }

        // 4. Success
        startTransition(() => {
          onDraftGenerated({
            intro: streamResult.data.intro,
            epilogue: streamResult.data.epilogue,
            moments: persistResult.data.moments,
          });
          setModalOpen(false);
          setStatus({ step: "idle" });
        });
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
        setStatus({
          step: "error",
          message:
            "Não foi possível gerar o rascunho mágico. Tente novamente.",
        });
      } finally {
        abortRef.current = null;
      }
    },
    [storyId, selectedToneId, effectiveQuestions, existingAnswers, onDraftGenerated]
  );

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(nextOpen) => {
        if (isPending && !nextOpen) return;
        startTransition(() => setModalOpen(nextOpen));
      }}
    >
      {showTrigger ? (
        <Dialog.Trigger asChild>
          <button
            type="button"
            disabled={disabled}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
            Rascunho mágico em 60s
          </button>
        </Dialog.Trigger>
      ) : null}

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-neutral-950/50 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-bold text-neutral-900">
                Rascunho mágico em 60 segundos
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-neutral-600">
                {skippedCount > 0
                  ? `Já aproveitamos o que você respondeu em "Para quem". Responda só mais ${effectiveQuestions.length} perguntas rápidas para a IA criar seus momentos.`
                  : `Responda às ${effectiveQuestions.length} perguntas abaixo com suas palavras e a IA monta uma primeira versão totalmente editável da sua história.`}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                disabled={isPending}
                aria-label="Fechar rascunho mágico"
                className="rounded-md p-1.5 text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-40"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
            {tones.length > 0 ? (
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={toneSelectId}
                  className="text-xs font-medium text-neutral-700"
                >
                  Tom da narrativa
                </label>
                <select
                  id={toneSelectId}
                  name="toneId"
                  disabled={disabled || isPending}
                  value={selectedToneId}
                  onChange={(e) => setSelectedToneId(e.target.value)}
                  className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
                >
                  {tones.map((tone) => (
                    <option key={tone.id} value={tone.id}>
                      {tone.label} — {tone.description}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            {skippedCount > 0 ? (
              <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                Suas respostas da etapa anterior já foram incluídas automaticamente
                como contexto para a IA.
              </p>
            ) : null}

            {effectiveQuestions.map((question, idx) => {
              const fieldId = `${baseQuestionId}-${question.id}`;
              return (
                <div key={question.id} className="flex flex-col gap-1">
                  <label
                    htmlFor={fieldId}
                    className="text-xs font-medium text-neutral-800"
                  >
                    {question.prompt}
                  </label>
                  <textarea
                    id={fieldId}
                    name={`answer_${question.id}`}
                    rows={2}
                    required={question.required}
                    disabled={disabled || isPending}
                    placeholder={question.placeholder}
                    aria-describedby={
                      question.helperText ? `${fieldId}-helper` : undefined
                    }
                    className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
                  />
                  {question.helperText ? (
                    <p
                      id={`${fieldId}-helper`}
                      className="text-[11px] text-neutral-500"
                    >
                      {question.helperText}
                    </p>
                  ) : (
                    <span className="sr-only">Pergunta {idx + 1}</span>
                  )}
                </div>
              );
            })}

            <div aria-live="polite">
              {status.step === "unavailable" ? (
                <p
                  role="status"
                  className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
                >
                  {status.message}
                </p>
              ) : null}

              {status.step === "quota_exceeded" || status.step === "error" ? (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800"
                >
                  {status.message}
                </p>
              ) : null}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-neutral-200 pt-4">
              <Dialog.Close asChild>
                <button
                  type="button"
                  disabled={isPending}
                  className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
                >
                  Cancelar
                </button>
              </Dialog.Close>
              <button
                type="submit"
                disabled={disabled || isPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {status.step === "generating"
                  ? "Gerando rascunho..."
                  : status.step === "persisting"
                    ? "Salvando..."
                    : "Gerar rascunho mágico"}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
