"use client";

import { Check, Sparkles } from "lucide-react";
import { startTransition, useActionState, useId, useState } from "react";
import {
  generateTimelineFromFreeTextAction,
  type FreeTextTimelineActionState,
  type GeneratedDraftMoment,
} from "@/actions/ai";
import { Button } from "@/components/ui/button";
import type { Tone } from "@/occasions";

const INITIAL_STATE: FreeTextTimelineActionState = { status: "idle" };

export interface FreeTextTimelinePanelProps {
  storyId: string;
  tones: Tone[];
  disabled?: boolean;
  onMomentsGenerated: (moments: GeneratedDraftMoment[]) => void;
}

export function FreeTextTimelinePanel({
  storyId,
  tones,
  disabled = false,
  onMomentsGenerated,
}: FreeTextTimelinePanelProps) {
  const textAreaId = useId();
  const toneSelectId = useId();
  const [freeText, setFreeText] = useState("");
  const [toneId, setToneId] = useState(tones[0]?.id ?? "");

  const [state, dispatch, isPending] = useActionState<
    FreeTextTimelineActionState,
    FormData
  >(async (prev, formData) => {
    const res = await generateTimelineFromFreeTextAction(prev, formData);
    if (res.status === "success" && res.moments.length > 0) {
      startTransition(() => {
        onMomentsGenerated(res.moments);
        setFreeText("");
      });
    }
    return res;
  }, INITIAL_STATE);

  return (
    <form action={dispatch} className="flex flex-col gap-4">
      <input type="hidden" name="storyId" value={storyId} />

      <p className="text-sm text-ink-soft">
        Escreva ou cole um relato livre (ou anotações do celular) contando a
        história do seu jeito. A IA separa automaticamente em momentos
        organizados na linha do tempo, preservando seus fatos reais.
      </p>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={textAreaId} className="text-sm font-medium text-ink">
          Conte a história do seu jeito
        </label>
        <textarea
          id={textAreaId}
          name="freeText"
          rows={6}
          required
          minLength={20}
          maxLength={6000}
          disabled={disabled || isPending}
          value={freeText}
          onChange={(e) => setFreeText(e.target.value)}
          placeholder="Ex.: A gente se conheceu em maio de 2022 na faculdade, no dia que caiu uma chuva enorme e dividimos o guarda-chuva. Em outubro fizemos nossa primeira viagem pra praia e rimos muito quando erramos o caminho..."
          className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
        />
      </div>

      {tones.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={toneSelectId}
            className="text-sm font-medium text-ink-soft"
          >
            Tom da narrativa
          </label>
          <select
            id={toneSelectId}
            name="toneId"
            disabled={disabled || isPending}
            value={toneId}
            onChange={(e) => setToneId(e.target.value)}
            className="rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
          >
            {tones.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label} — {t.description}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {state.status === "error" ||
      state.status === "quota_exceeded" ||
      state.status === "unavailable" ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
        >
          {state.message}
        </p>
      ) : null}

      {state.status === "success" ? (
        <p
          role="status"
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          {state.moments.length}{" "}
          {state.moments.length === 1
            ? "momento criado e adicionado"
            : "momentos criados e adicionados"}{" "}
          à sua linha do tempo!
        </p>
      ) : null}

      <div className="flex justify-end">
        <Button
          variant="primary"
          type="submit"
          disabled={disabled || isPending || freeText.trim().length < 20}
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {isPending
            ? "Organizando momentos..."
            : "Organizar em momentos com IA"}
        </Button>
      </div>
    </form>
  );
}
