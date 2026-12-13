"use client";

import { Check, Lock } from "lucide-react";
import { startTransition, useState } from "react";
import {
  getUpgradePriceCents,
  PLANS,
  type PlanId,
} from "@/lib/plans";
import { UpgradeNotice } from "@/components/creator/upgrade-notice";
import { Button } from "@/components/ui/button";
import type { OccasionId } from "@/occasions";
import { getAllowedThemes, getTheme, type ThemeId } from "@/themes";

export interface ThemePickerProps {
  occasionId: OccasionId;
  themes: ThemeId[];
  selectedThemeId: ThemeId;
  mode: "create" | "edit";
  /** Plano vigente (pago no modo edição, escolhido na criação). */
  paidPlanId: PlanId;
  /** História já paga: o aviso fala do plano da história. */
  isPaid?: boolean;
  disabled?: boolean;
  onSelectTheme: (themeId: ThemeId) => void;
  onRequestUpgrade?: (targetPlanId: PlanId) => void;
  onSeePlans?: () => void;
}

export function formatReaisCompact(cents: number): string {
  const reais = cents / 100;
  if (cents % 100 === 0) {
    return `R$ ${reais.toFixed(0)}`;
  }
  return `R$ ${reais.toFixed(2).replace(".", ",")}`;
}

export function ThemePicker({
  occasionId,
  themes,
  selectedThemeId,
  mode,
  paidPlanId,
  isPaid = false,
  disabled = false,
  onSelectTheme,
  onRequestUpgrade,
  onSeePlans,
}: ThemePickerProps) {
  const [upgradePromptTheme, setUpgradePromptTheme] = useState<ThemeId | null>(
    null
  );

  const allowedThemeIds = new Set(
    getAllowedThemes(occasionId, paidPlanId).map((t) => t.id)
  );

  const upgradeTargetPlan: PlanId = "completo";
  const upgradeDiffCents =
    paidPlanId === "essencial"
      ? getUpgradePriceCents(paidPlanId, upgradeTargetPlan)
      : null;

  function handleThemeClick(themeId: ThemeId, isLocked: boolean) {
    if (disabled) return;
    if (isLocked) {
      startTransition(() => {
        setUpgradePromptTheme(themeId);
      });
      return;
    }

    startTransition(() => {
      setUpgradePromptTheme(null);
      onSelectTheme(themeId);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        role="group"
        aria-label="Escolha o tema visual da história"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {themes.map((themeId) => {
          const theme = getTheme(themeId);
          const isSelected = selectedThemeId === themeId;
          const isLocked = !allowedThemeIds.has(themeId);

          return (
            <button
              key={themeId}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => handleThemeClick(themeId, isLocked)}
              className={`flex flex-col overflow-hidden rounded-xl border text-left transition ${
                isSelected
                  ? "border-brand bg-cream ring-2 ring-brand"
                  : "border-line bg-white hover:border-ink-soft"
              } ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
            >
              <div
                className="relative h-16 w-full overflow-hidden"
                data-color-scheme={theme.colorScheme}
                data-bg-animation={theme.backgroundAnimation}
                style={{
                  ...theme.cssVars as React.CSSProperties,
                  backgroundColor: theme.cssVars["--bg"],
                  color: theme.cssVars["--fg"],
                }}
                aria-hidden="true"
              >
                <div
                  className="absolute inset-x-0 bottom-0 h-6"
                  style={{
                    background: `linear-gradient(to top, ${isSelected ? "#fafafa" : "#ffffff"}, transparent)`,
                  }}
                />
              </div>

              <div className="flex flex-col gap-2 p-4 pt-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-5 w-5 rounded-full border border-black/15"
                      style={{ backgroundColor: theme.cssVars["--bg"] }}
                      aria-hidden="true"
                    />
                    <span
                      className="inline-block h-5 w-5 rounded-full border border-black/15"
                      style={{ backgroundColor: theme.cssVars["--accent"] }}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold text-ink">
                      {theme.name}
                    </span>
                  </div>

                  {isSelected ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-[11px] font-medium text-white">
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Ativo
                    </span>
                  ) : null}
                </div>

                <p className="text-sm leading-relaxed text-ink-soft">
                  {theme.description}
                </p>

              {isLocked && upgradeDiffCents !== null ? (
                <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-medium text-amber-900">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  disponível no {PLANS[upgradeTargetPlan].name} — +
                  {formatReaisCompact(upgradeDiffCents)}
                </span>
              ) : null}
              </div>
            </button>
          );
        })}
      </div>

      {upgradePromptTheme && upgradeDiffCents !== null ? (
        <div role="region" aria-label="Oferta de upgrade de tema">
          <UpgradeNotice
            currentPlanId={paidPlanId}
            paid={isPaid}
            feature="Temas exclusivos"
            requiredPlanId={upgradeTargetPlan}
            description={`O tema ${getTheme(upgradePromptTheme).name} faz parte do ${PLANS[upgradeTargetPlan].name} (+${formatReaisCompact(upgradeDiffCents)}), que libera todos os temas, música e edição para sempre.`}
            onSeePlans={() => onSeePlans?.()}
            action={
              <Button
                variant="secondary"
                onClick={() =>
                  startTransition(() => {
                    onRequestUpgrade?.(upgradeTargetPlan);
                  })
                }
              >
                Fazer upgrade para {PLANS[upgradeTargetPlan].name} (+
                {formatReaisCompact(upgradeDiffCents)})
              </Button>
            }
          />
        </div>
      ) : null}
    </div>
  );
}
