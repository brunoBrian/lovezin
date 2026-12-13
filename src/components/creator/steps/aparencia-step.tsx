"use client";

import { startTransition, type Dispatch, type SetStateAction } from "react";
import type { UpdateStoryPatch } from "@/actions/story";
import { UpgradeNotice } from "@/components/creator/upgrade-notice";
import { Button } from "@/components/ui/button";
import type { PlanExcess, PlanId } from "@/lib/plans";
import { parseYoutubeVideoId } from "@/lib/youtube";
import type { OccasionConfig } from "@/occasions";
import type { BackgroundAnimation, ThemeId } from "@/themes";
import { AnimationPicker } from "../animation-picker";
import type { CreatorStepId } from "../creator-steps";
import { PlanExcessBanner } from "../plan-excess-banner";
import { ThemePicker } from "../theme-picker";

export interface AparenciaStepProps {
  occasion: OccasionConfig;
  themeId: ThemeId;
  mode: "create" | "edit";
  effectivePlanId: PlanId;
  isFormDisabled: boolean;
  handleThemeSelect: (nextTheme: ThemeId) => void;
  handleRequestUpgrade: (targetPlan: PlanId) => void;
  backgroundAnimation: BackgroundAnimation | null;
  setBackgroundAnimation: Dispatch<SetStateAction<BackgroundAnimation | null>>;
  persistPatch: (patch: UpdateStoryPatch) => void;
  musicUrlId: string;
  musicLocked: boolean;
  musicUrl: string;
  setMusicUrl: Dispatch<SetStateAction<string>>;
  setStep: Dispatch<SetStateAction<CreatorStepId>>;
  goToPlans: () => void;
  /** Excessos do plano em vigor (mesma fonte que o checkout). */
  planExcesses: PlanExcess[];
}

/** Voltar/avançar de Aparência (botões da etapa e barra mobile). */
export function getAparenciaNavigation(setStep: (step: CreatorStepId) => void) {
  return {
    back: () => startTransition(() => setStep("momentos")),
    next: () => startTransition(() => setStep("revisao")),
    nextLabel: "Ir para Revisão",
  };
}

export function AparenciaStep({
  occasion,
  themeId,
  mode,
  effectivePlanId,
  isFormDisabled,
  handleThemeSelect,
  handleRequestUpgrade,
  backgroundAnimation,
  setBackgroundAnimation,
  persistPatch,
  musicUrlId,
  musicLocked,
  musicUrl,
  setMusicUrl,
  setStep,
  goToPlans,
  planExcesses,
}: AparenciaStepProps) {
  const nav = getAparenciaNavigation(setStep);
  return (
    <section
      aria-label="Aparência"
      className="flex flex-col gap-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <PlanExcessBanner
        planId={effectivePlanId}
        excesses={planExcesses}
        onSeePlans={goToPlans}
      />

      <div>
        <h2 className="text-base font-semibold text-neutral-900">
          Tema visual
        </h2>
        <p className="mt-1 text-xs text-neutral-600">
          Veja o resultado instantaneamente na pré-visualização ao lado.
        </p>
      </div>

      <ThemePicker
        occasionId={occasion.id}
        themes={occasion.themes}
        selectedThemeId={themeId}
        mode={mode}
        paidPlanId={effectivePlanId}
        disabled={isFormDisabled}
        onSelectTheme={handleThemeSelect}
        onRequestUpgrade={handleRequestUpgrade}
        onSeePlans={goToPlans}
      />

      <div className="flex flex-col gap-3 border-t border-neutral-200 pt-5">
        <div>
          <h3 className="text-sm font-semibold text-neutral-900">
            Animação de fundo
          </h3>
          <p className="mt-0.5 text-xs text-neutral-600">
            Escolha o efeito que vai dar movimento ao fundo da sua
            história.
          </p>
        </div>

        <AnimationPicker
          selectedThemeId={themeId}
          selectedAnimation={backgroundAnimation}
          disabled={isFormDisabled}
          onSelectAnimation={(nextAnim) => {
            startTransition(() => setBackgroundAnimation(nextAnim));
            persistPatch({ backgroundAnimation: nextAnim });
          }}
        />
      </div>

      <div className="flex flex-col gap-1.5 border-t border-neutral-200 pt-4">
        <label
          htmlFor={musicUrlId}
          className="text-xs font-medium text-neutral-700"
        >
          Música de fundo (link do YouTube, opcional)
        </label>
        {musicLocked ? (
          <UpgradeNotice
            currentPlanId={effectivePlanId}
            feature="Música de fundo"
            requiredPlanId="completo"
            description="Música de fundo faz parte dos planos Completo e Inesquecível."
            onSeePlans={goToPlans}
            action={
              <Button
                variant="secondary"
                onClick={() => handleRequestUpgrade("completo")}
              >
                {mode === "edit" ? "Fazer upgrade" : "Trocar para Completo"}
              </Button>
            }
          />
        ) : (
          <>
            <input
              id={musicUrlId}
              type="url"
              disabled={isFormDisabled}
              value={musicUrl}
              onChange={(e) => setMusicUrl(e.target.value)}
              onBlur={() =>
                persistPatch({ musicUrl: musicUrl.trim() || null })
              }
              placeholder="https://www.youtube.com/watch?v=..."
              className={`rounded-lg border px-3 py-2 text-sm text-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100 ${
                musicUrl.trim() && !parseYoutubeVideoId(musicUrl)
                  ? "border-red-400 focus:border-red-500"
                  : "border-neutral-300 focus:border-neutral-900"
              }`}
            />
            {musicUrl.trim() && !parseYoutubeVideoId(musicUrl) ? (
              <p className="text-xs text-red-600">
                Link inválido. Cole um link do YouTube (ex: youtube.com/watch?v=... ou youtu.be/...).
              </p>
            ) : musicUrl.trim() && parseYoutubeVideoId(musicUrl) ? (
              <p className="text-xs text-emerald-700">
                Link do YouTube válido.
              </p>
            ) : null}
          </>
        )}
      </div>

      {/* No mobile a MobileActionBar assume estes botões. */}
      <div className="hidden items-center justify-between lg:flex">
        <button
          type="button"
          onClick={nav.back}
          className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100"
        >
          Voltar
        </button>
        <button
          type="button"
          onClick={nav.next}
          className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800"
        >
          {nav.nextLabel}
        </button>
      </div>
    </section>
  );
}
