"use client";

import type { Dispatch, SetStateAction } from "react";
import type { UpdateStoryPatch } from "@/actions/story";

export interface CartaFinalProps {
  epilogue: string;
  setEpilogue: Dispatch<SetStateAction<string>>;
  persistPatch: (patch: UpdateStoryPatch) => void;
  isFormDisabled: boolean;
}

/** Único campo de epílogo da história ("Carta final"). */
export function CartaFinal({
  epilogue,
  setEpilogue,
  persistPatch,
  isFormDisabled,
}: CartaFinalProps) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-ink-soft">
        Escreva a mensagem que fecha a história. Pense no que você gostaria que
        a pessoa sentisse ao terminar de ler.
      </p>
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
        className="rounded-lg border border-line px-3 py-2 text-base text-ink focus:border-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-neutral-100"
      />
    </div>
  );
}
