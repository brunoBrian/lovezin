"use client";

import { Lightbulb } from "lucide-react";
import { startTransition } from "react";

export interface MomentSuggestionsProps {
  suggestions: string[];
  disabled?: boolean;
  onSelectSuggestion: (title: string) => void;
}

export function MomentSuggestions({
  suggestions,
  disabled = false,
  onSelectSuggestion,
}: MomentSuggestionsProps) {
  if (suggestions.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1.5 text-sm font-medium text-ink-soft">
        <Lightbulb className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
        <span>Garimpo de momentos esquecidos</span>
      </div>
      <div
        role="group"
        aria-label="Sugestões de momentos"
        className="flex flex-wrap gap-1.5"
      >
        {suggestions.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            disabled={disabled}
            onClick={() => startTransition(() => onSelectSuggestion(suggestion))}
            className="rounded-full border border-line bg-white px-2.5 py-1 text-sm text-ink-soft transition hover:border-ink-soft hover:bg-cream disabled:cursor-not-allowed disabled:opacity-50"
          >
            {suggestion}
          </button>
        ))}
      </div>
    </div>
  );
}
