"use client";

import { Check, Feather, Sparkles } from "lucide-react";
import {
  startTransition,
  useActionState,
  useId,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import {
  generatePoemOrLetterAction,
  type PoemOrLetterActionState,
} from "@/actions/ai";
import type { UpdateStoryPatch } from "@/actions/story";
import { Button } from "@/components/ui/button";
import type { Tone } from "@/occasions";

const INITIAL_POEM_STATE: PoemOrLetterActionState = { status: "idle" };

export interface CartaFinalProps {
  storyId?: string | null;
  tones?: Tone[];
  epilogue: string;
  setEpilogue: Dispatch<SetStateAction<string>>;
  persistPatch: (patch: UpdateStoryPatch) => void;
  isFormDisabled: boolean;
}

/** Único campo de epílogo da história ("Carta final") + gerador de poema/carta com IA. */
export function CartaFinal({
  storyId = null,
  tones = [],
  epilogue,
  setEpilogue,
  persistPatch,
  isFormDisabled,
}: CartaFinalProps) {
  const toneSelectId = useId();
  const extraNotesId = useId();
  const [aiOpen, setAiOpen] = useState(false);
  const [style, setStyle] = useState<"poem" | "letter">("poem");
  const [toneId, setToneId] = useState(tones[0]?.id ?? "");
  const [extraNotes, setExtraNotes] = useState("");
  const [applied, setApplied] = useState(false);

  const [state, dispatch, isPending] = useActionState<
    PoemOrLetterActionState,
    FormData
  >(async (prev, formData) => {
    setApplied(false);
    return generatePoemOrLetterAction(prev, formData);
  }, INITIAL_POEM_STATE);

  function handleApplyGenerated(text: string) {
    startTransition(() => {
      setEpilogue(text);
      setApplied(true);
    });
    persistPatch({ epilogue: text.trim() || null });
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-ink-soft">
        Escreva a mensagem que fecha a história. Pense no que você gostaria que
        a pessoa sentisse ao terminar de ler.
      </p>

      {storyId && !isFormDisabled ? (
        <div className="rounded-xl border border-brand/25 bg-brand/5 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Feather className="h-4 w-4 text-brand" aria-hidden="true" />
              <span className="text-sm font-semibold text-ink">
                Poema ou Carta sob medida com IA
              </span>
            </div>
            <button
              type="button"
              onClick={() => startTransition(() => setAiOpen((v) => !v))}
              className="rounded-lg border border-brand/30 bg-white px-3 py-1.5 text-xs font-semibold text-brand transition hover:bg-brand/10"
            >
              {aiOpen ? "Fechar" : "Gerar com IA"}
            </button>
          </div>

          {aiOpen ? (
            <form action={dispatch} className="mt-3 flex flex-col gap-3 border-t border-brand/15 pt-3">
              <input type="hidden" name="storyId" value={storyId} />
              <input type="hidden" name="style" value={style} />

              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Formato do texto">
                <button
                  type="button"
                  role="radio"
                  aria-checked={style === "poem"}
                  onClick={() => setStyle("poem")}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    style === "poem"
                      ? "bg-brand text-white"
                      : "border border-line bg-white text-ink-soft hover:text-ink"
                  }`}
                >
                  Poema sob medida
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={style === "letter"}
                  onClick={() => setStyle("letter")}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    style === "letter"
                      ? "bg-brand text-white"
                      : "border border-line bg-white text-ink-soft hover:text-ink"
                  }`}
                >
                  Carta emocionante
                </button>
              </div>

              {tones.length > 0 ? (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor={toneSelectId}
                    className="text-xs font-medium text-ink-soft"
                  >
                    Tom
                  </label>
                  <select
                    id={toneSelectId}
                    name="toneId"
                    disabled={isPending}
                    value={toneId}
                    onChange={(e) => setToneId(e.target.value)}
                    className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm text-ink focus:border-brand focus:outline-none"
                  >
                    {tones.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div className="flex flex-col gap-1">
                <label
                  htmlFor={extraNotesId}
                  className="text-xs font-medium text-ink-soft"
                >
                  Algum detalhe especial que não pode faltar? (opcional)
                </label>
                <input
                  id={extraNotesId}
                  name="extraNotes"
                  type="text"
                  maxLength={500}
                  disabled={isPending}
                  value={extraNotes}
                  onChange={(e) => setExtraNotes(e.target.value)}
                  placeholder="Ex.: citar nossa viagem para o litoral e agradecer pelo apoio"
                  className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm text-ink focus:border-brand focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-ink-soft">
                  Usa os nomes, dedicatória e momentos já salvos na história.
                </span>
                <Button variant="primary" type="submit" disabled={isPending}>
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {isPending
                    ? "Escrevendo..."
                    : style === "poem"
                      ? "Criar poema"
                      : "Criar carta"}
                </Button>
              </div>

              {state.status === "error" ||
              state.status === "quota_exceeded" ||
              state.status === "unavailable" ? (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
                >
                  {state.message}
                </p>
              ) : null}

              {state.status === "success" ? (
                <div className="flex flex-col gap-2.5 rounded-xl border border-line bg-white p-3.5">
                  <p className="whitespace-pre-line text-sm leading-relaxed text-ink">
                    {state.text}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
                    <span className="text-xs text-ink-soft">
                      {applied
                        ? "Aplicado na carta final!"
                        : "Gostou? Aplique e edite como quiser."}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleApplyGenerated(state.text)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {applied ? "Aplicado" : "Usar na carta final"}
                    </button>
                  </div>
                </div>
              ) : null}
            </form>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-2 rounded-lg border border-line bg-cream p-3">
        <p className="text-sm font-medium text-ink">Inspiração para sua carta:</p>
        <ul className="flex flex-col gap-1 text-sm text-ink-soft">
          <li>• O que você mais quer que essa pessoa saiba?</li>
          <li>• O que vocês viveram que mais marcou você?</li>
          <li>• Como você imagina o futuro de vocês?</li>
        </ul>
      </div>
      <label htmlFor="carta-final" className="text-sm font-semibold text-ink">
        Carta final
      </label>
      <textarea
        id="carta-final"
        rows={6}
        disabled={isFormDisabled}
        value={epilogue}
        onChange={(e) => setEpilogue(e.target.value)}
        onBlur={() => persistPatch({ epilogue: epilogue.trim() || null })}
        placeholder="Escreva sua carta final aqui..."
        className="rounded-lg border border-line px-3 py-2 text-base text-ink focus:border-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
      />
    </div>
  );
}
