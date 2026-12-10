"use client";

import { Check, Lock, Sparkles } from "lucide-react";
import { startTransition, useState } from "react";
import {
  getUpgradePriceCents,
  PLANS,
  type PlanId,
} from "@/lib/plans";
import type { OccasionId } from "@/occasions";
import { getAllowedThemes, getTheme, type ThemeId } from "@/themes";

export interface ThemePickerProps {
  occasionId: OccasionId;
  themes: ThemeId[];
  selectedThemeId: ThemeId;
  mode: "create" | "edit";
  paidPlanId?: PlanId | null;
  disabled?: boolean;
  onSelectTheme: (themeId: ThemeId) => void;
  onRequestUpgrade?: (targetPlanId: PlanId) => void;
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
  paidPlanId = null,
  disabled = false,
  onSelectTheme,
  onRequestUpgrade,
}: ThemePickerProps) {
  const [upgradePromptTheme, setUpgradePromptTheme] = useState<ThemeId | null>(
    null
  );

  const allowedThemeIds = paidPlanId
    ? new Set(getAllowedThemes(occasionId, paidPlanId).map((t) => t.id))
    : null;

  const upgradeTargetPlan: PlanId = "completo";
  const upgradeDiffCents =
    paidPlanId && paidPlanId === "essencial"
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
          const isLocked =
            allowedThemeIds !== null && !allowedThemeIds.has(themeId);

          return (
            <button
              key={themeId}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => handleThemeClick(themeId, isLocked)}
              className={`flex flex-col overflow-hidden rounded-xl border text-left transition ${
                isSelected
                  ? "border-neutral-900 bg-neutral-50 ring-2 ring-neutral-900"
                  : "border-neutral-200 bg-white hover:border-neutral-400"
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
                    <span className="text-sm font-semibold text-neutral-900">
                      {theme.name}
                    </span>
                  </div>

                  {isSelected ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-neutral-900 px-2 py-0.5 text-[11px] font-medium text-white">
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Ativo
                    </span>
                  ) : null}
                </div>

                <p className="text-xs leading-relaxed text-neutral-600">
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
        <div
          role="region"
          aria-label="Oferta de upgrade de tema"
          className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <div className="flex items-start gap-2">
            <Sparkles
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <p>
              O tema <strong>{getTheme(upgradePromptTheme).name}</strong> é
              exclusivo de planos superiores. Faça upgrade para o{" "}
              <strong>{PLANS[upgradeTargetPlan].name}</strong> (+
              {formatReaisCompact(upgradeDiffCents)}) para desbloquear todos os
              temas, música e edição para sempre.
            </p>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                startTransition(() => {
                  onRequestUpgrade?.(upgradeTargetPlan);
                })
              }
              className="rounded-lg bg-amber-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-amber-800"
            >
              Fazer upgrade para {PLANS[upgradeTargetPlan].name} (+
              {formatReaisCompact(upgradeDiffCents)})
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
