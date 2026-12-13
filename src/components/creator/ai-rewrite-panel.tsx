"use client";

import { Check, Sparkles } from "lucide-react";
import { startTransition, useActionState, useId, useState } from "react";
import {
  rewriteMomentWithAiAction,
  type RewriteActionState,
} from "@/actions/ai";
import type { Tone } from "@/occasions";

export interface AiRewritePanelProps {
  storyId: string;
  momentId: string;
  title: string;
  text: string;
  date?: string | null;
  tones: Tone[];
  disabled?: boolean;
  onApplyVersion: (versionText: string) => void;
}

const INITIAL_REWRITE_STATE: RewriteActionState = { status: "idle" };

export function AiRewritePanel({
  storyId,
  momentId,
  title,
  text,
  date,
  tones,
  disabled = false,
  onApplyVersion,
}: AiRewritePanelProps) {
  const toneSelectId = useId();
  const [selectedToneId, setSelectedToneId] = useState<string>(
    tones[0]?.id ?? ""
  );
  const [appliedIndex, setAppliedIndex] = useState<number | null>(null);

  const [state, dispatch, isPending] = useActionState<
    RewriteActionState,
    FormData
  >(async (prevState, formData) => {
    setAppliedIndex(null);
    return rewriteMomentWithAiAction(prevState, formData);
  }, INITIAL_REWRITE_STATE);

  const canSubmit = !disabled && !isPending && text.trim().length > 0;

  return (
    <div
      data-moment-ai={momentId}
      className="flex flex-col gap-3 rounded-lg border border-line bg-cream/80 p-3"
    >
      <form
        action={dispatch}
        className="flex flex-wrap items-end justify-between gap-2"
      >
        <input type="hidden" name="storyId" value={storyId} />
        <input type="hidden" name="title" value={title} />
        <input type="hidden" name="date" value={date ?? ""} />
        <input type="hidden" name="text" value={text} />

        {tones.length > 0 ? (
          <div className="flex flex-col gap-1">
            <label
              htmlFor={toneSelectId}
              className="text-[11px] font-medium text-ink-soft"
            >
              Tom da reescrita
            </label>
            <select
              id={toneSelectId}
              name="toneId"
              disabled={disabled || isPending}
              value={selectedToneId}
              onChange={(e) => setSelectedToneId(e.target.value)}
              className="rounded-md border border-line bg-white px-2.5 py-1.5 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
            >
              {tones.map((tone) => (
                <option key={tone.id} value={tone.id}>
                  {tone.label}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex items-center gap-1.5 rounded-md border border-line bg-white px-3 py-1.5 text-sm font-semibold text-ink transition hover:bg-cream disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
          {isPending ? "Gerando sugestões..." : "Melhorar com IA"}
        </button>
      </form>

      <div aria-live="polite" className="flex flex-col gap-2">
        {state.status === "unavailable" ? (
          <p
            role="status"
            className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
          >
            {state.message}
          </p>
        ) : null}

        {state.status === "quota_exceeded" || state.status === "error" ? (
          <p
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800"
          >
            {state.message}
          </p>
        ) : null}

        {state.status === "success" ? (
          <div
            aria-label="Sugestões da IA"
            className="flex flex-col gap-2"
          >
            <div className="flex items-center justify-between text-[11px] text-ink-soft">
              <span>
                Escolha uma sugestão para aplicar no campo de texto acima:
              </span>
              <span>
                {state.remaining === 1
                  ? "1 sugestão restante"
                  : `${state.remaining} sugestões restantes`}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {state.versions.map((version, idx) => {
                const isApplied = appliedIndex === idx;
                return (
                  <div
                    key={`${momentId}-v-${idx}`}
                    className={`flex flex-col justify-between gap-2 rounded-lg border p-2.5 text-sm ${
                      isApplied
                        ? "border-emerald-400 bg-emerald-50/70"
                        : "border-line bg-white"
                    }`}
                  >
                    <p className="whitespace-pre-line leading-relaxed text-ink">
                      {version}
                    </p>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        startTransition(() => {
                          setAppliedIndex(idx);
                          onApplyVersion(version);
                        });
                      }}
                      className="inline-flex items-center justify-center gap-1 rounded-md border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:bg-cream disabled:opacity-50"
                    >
                      {isApplied ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                          Versão aplicada
                        </>
                      ) : (
                        "Usar esta versão"
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
