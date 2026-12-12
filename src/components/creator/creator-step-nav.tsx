"use client";

import { startTransition } from "react";
import { Check } from "lucide-react";
import type { CreatorStepId, StepStatus } from "./creator-steps";

export interface CreatorStepNavProps {
  steps: readonly CreatorStepId[];
  statuses: Record<CreatorStepId, StepStatus>;
  labels: Record<CreatorStepId, string>;
  onSelect: (id: CreatorStepId) => void;
}

const STATUS_SUFFIX: Partial<Record<StepStatus, string>> = {
  done: ", concluída",
  pending: ", com pendência",
};

const PILL_CLASS: Record<StepStatus, string> = {
  current: "bg-brand text-white",
  done: "border border-line bg-white text-ink hover:bg-cream",
  pending: "border border-line bg-white text-ink hover:bg-cream",
  unvisited: "border border-line bg-transparent text-ink-soft hover:bg-cream",
};

export function CreatorStepNav({
  steps,
  statuses,
  labels,
  onSelect,
}: CreatorStepNavProps) {
  return (
    <nav
      aria-label="Etapas da criação"
      className="flex flex-wrap items-center gap-2"
    >
      {steps.map((id, idx) => {
        const status = statuses[id];
        const suffix = STATUS_SUFFIX[status];
        return (
          <button
            key={id}
            type="button"
            aria-current={status === "current" ? "step" : undefined}
            onClick={() => startTransition(() => onSelect(id))}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${PILL_CLASS[status]}`}
          >
            {status === "done" ? (
              <Check className="h-4 w-4 text-brand" aria-hidden="true" />
            ) : null}
            {status === "pending" ? (
              <span
                className="h-2 w-2 rounded-full bg-amber-500"
                aria-hidden="true"
              />
            ) : null}
            <span>
              {idx + 1}. {labels[id]}
            </span>
            {suffix ? <span className="sr-only">{suffix}</span> : null}
          </button>
        );
      })}
    </nav>
  );
}
