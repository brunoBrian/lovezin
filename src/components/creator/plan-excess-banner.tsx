"use client";

import { AlertCircle } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { PLANS, type PlanExcess, type PlanId } from "@/lib/plans";
import { describeExcess } from "./plan-choice";

export interface PlanExcessBannerProps {
  planId: PlanId;
  excesses: PlanExcess[];
  onSeePlans: () => void;
}

/**
 * Explica o que está fora do plano em vigor. Nada é escondido nem apagado:
 * a pessoa decide entre remover itens ou trocar de plano.
 *
 * `role="status"` com nome acessível (o título), porque a mesma tela tem
 * outros `role="status"` (salvamento, uploads).
 */
export function PlanExcessBanner({
  planId,
  excesses,
  onSeePlans,
}: PlanExcessBannerProps) {
  const titleId = useId();
  if (excesses.length === 0) return null;

  return (
    <div
      role="status"
      aria-labelledby={titleId}
      className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
    >
      <div className="flex items-start gap-2">
        <AlertCircle
          className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
          aria-hidden="true"
        />
        <div className="flex flex-col gap-2">
          <p id={titleId} className="font-semibold">
            {`Alguns itens estão fora do plano ${PLANS[planId].name}`}
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {excesses.map((item) => (
              <li key={item.kind}>{describeExcess(item, planId)}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="md" onClick={onSeePlans}>
          Ver planos
        </Button>
      </div>
    </div>
  );
}

/** Selo de item fora do plano em vigor (nada é escondido nem apagado). */
export function OverLimitBadge({ planName }: { planName?: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900">
      {planName ? `Fora do ${planName}` : "Fora do plano"}
    </span>
  );
}
