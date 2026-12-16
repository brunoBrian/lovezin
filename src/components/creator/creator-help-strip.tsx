"use client";

import { FileText, Lock, Mic, Route, Sparkles, type LucideIcon } from "lucide-react";
import { useId } from "react";

export interface CreatorHelpStripProps {
  onMagicDraft?: () => void;
  onFreeTextTimeline?: () => void;
  onTellByAudio?: () => void;
  onNarrativeArc?: () => void;
  locked: { tellByAudio: boolean; arc: boolean };
}

interface Shortcut {
  label: string;
  icon: LucideIcon;
  onClick?: () => void;
  locked: boolean;
}

/**
 * Faixa "Precisa de ajuda?" no topo da linha do tempo. Cada atalho delega a
 * abertura do painel ao pai; atalhos bloqueados exibem cadeado e o pai mostra
 * o UpgradeNotice no lugar do painel.
 */
export function CreatorHelpStrip({
  onMagicDraft,
  onFreeTextTimeline,
  onTellByAudio,
  onNarrativeArc,
  locked,
}: CreatorHelpStripProps) {
  const titleId = useId();
  const shortcuts: Shortcut[] = [
    { label: "Rascunho mágico", icon: Sparkles, onClick: onMagicDraft, locked: false },
    { label: "Texto → Linha do tempo", icon: FileText, onClick: onFreeTextTimeline, locked: false },
    { label: "Conte por áudio", icon: Mic, onClick: onTellByAudio, locked: locked.tellByAudio },
    { label: "Arco com IA", icon: Route, onClick: onNarrativeArc, locked: locked.arc },
  ].filter((s) => s.onClick);

  if (shortcuts.length === 0) return null;

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-2 rounded-xl border border-line bg-cream p-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <h3
        id={titleId}
        className="text-sm font-semibold text-ink"
      >
        Precisa de ajuda?
      </h3>
      <div className="flex flex-wrap gap-2">
        {shortcuts.map(({ label, icon: Icon, onClick, locked: isLocked }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-sm font-medium text-ink transition hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          >
            {isLocked ? (
              <Lock className="h-4 w-4 text-amber-700" aria-hidden="true" />
            ) : (
              <Icon className="h-4 w-4 text-brand" aria-hidden="true" />
            )}
            {label}
            {isLocked ? (
              <span className="sr-only"> (requer upgrade de plano)</span>
            ) : null}
          </button>
        ))}
      </div>
    </section>
  );
}
