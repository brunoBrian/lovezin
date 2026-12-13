import { Lock } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { PLANS, type PlanId } from "@/lib/plans";

export interface UpgradeNoticeProps {
  currentPlanId: PlanId;
  feature: string;
  requiredPlanId: PlanId;
  onSeePlans: () => void;
  /** Replaces the default second sentence ("{feature} fazem parte do ..."). */
  description?: string;
  /** Extra action rendered next to "Ver planos" (e.g. a direct upgrade CTA). */
  action?: ReactNode;
  /** História já paga (edição): fala do plano da história, não de "criando". */
  paid?: boolean;
}

export function UpgradeNotice({
  currentPlanId,
  feature,
  requiredPlanId,
  onSeePlans,
  description,
  action,
  paid = false,
}: UpgradeNoticeProps) {
  const second =
    description ?? `${feature} fazem parte do ${PLANS[requiredPlanId].name}.`;
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
      <div className="flex items-start gap-2">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <p>{`${paid ? "Sua história está" : "Você está criando"} no plano ${PLANS[currentPlanId].name}. ${second}`}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="md" variant="secondary" onClick={onSeePlans}>
          Ver planos
        </Button>
        {action}
      </div>
    </div>
  );
}
