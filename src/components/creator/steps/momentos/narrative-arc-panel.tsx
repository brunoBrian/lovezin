"use client";

import { Sparkles } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import type { NarrativeArcActionState } from "@/actions/ai";
import type { OccasionConfig } from "@/occasions";

export interface NarrativeArcPanelProps {
  storyId: string;
  occasion: OccasionConfig;
  momentCount: number;
  isFormDisabled: boolean;
  arcDispatch: (payload: FormData) => void;
  arcToneId: string;
  isGeneratingArc: boolean;
  arcTone: string;
  setArcTone: Dispatch<SetStateAction<string>>;
  arcState: NarrativeArcActionState;
}

export function NarrativeArcPanel({
  storyId,
  occasion,
  momentCount,
  isFormDisabled,
  arcDispatch,
  arcToneId,
  isGeneratingArc,
  arcTone,
  setArcTone,
  arcState,
}: NarrativeArcPanelProps) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-ink-soft">
        Gere abertura, frases de transição entre os momentos e fecho para
        conectar toda a sua história.
      </p>

      <form
        action={arcDispatch}
        className="flex flex-wrap items-end justify-between gap-3"
      >
        <input type="hidden" name="storyId" value={storyId} />
        {occasion.ai.tones.length > 0 ? (
          <div className="flex flex-col gap-1">
            <label
              htmlFor={arcToneId}
              className="text-sm font-medium text-ink"
            >
              Tom do arco narrativo
            </label>
            <select
              id={arcToneId}
              name="toneId"
              disabled={isFormDisabled || isGeneratingArc}
              value={arcTone}
              onChange={(e) => setArcTone(e.target.value)}
              className="min-h-11 rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-neutral-100"
            >
              {occasion.ai.tones.map((tone) => (
                <option key={tone.id} value={tone.id}>
                  {tone.label}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={isFormDisabled || isGeneratingArc || momentCount < 2}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {isGeneratingArc
            ? "Gerando arco narrativo..."
            : "Gerar abertura, transições e fecho"}
        </button>
      </form>

      {momentCount < 2 ? (
        <p className="text-sm text-ink-soft">
          Adicione pelo menos 2 momentos para gerar o arco narrativo.
        </p>
      ) : null}

      <div aria-live="polite">
        {arcState.status === "success" ? (
          <p role="status" className="text-sm font-medium text-emerald-700">
            Abertura, transições e fecho atualizados na sua história.
          </p>
        ) : arcState.status === "unavailable" ? (
          <p
            role="status"
            className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-sm text-amber-900"
          >
            {arcState.message}
          </p>
        ) : arcState.status === "quota_exceeded" ||
          arcState.status === "error" ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-sm font-medium text-red-800"
          >
            {arcState.message}
          </p>
        ) : null}
      </div>
    </div>
  );
}
