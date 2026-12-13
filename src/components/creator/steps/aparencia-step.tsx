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
  isPaid: boolean;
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
  isPaid,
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
      className="flex flex-col gap-6 rounded-2xl border border-line bg-white p-5 shadow-xs sm:p-6"
    >
      <PlanExcessBanner
        planId={effectivePlanId}
        excesses={planExcesses}
        onSeePlans={goToPlans}
      />

      <div>
        <h2
          tabIndex={-1}
          className="font-[family-name:var(--font-display-classico)] text-xl font-semibold text-ink focus:outline-none">
          Tema visual
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          Veja o resultado instantaneamente na pré-visualização ao lado.
        </p>
      </div>

      <ThemePicker
        occasionId={occasion.id}
        themes={occasion.themes}
        selectedThemeId={themeId}
        mode={mode}
        paidPlanId={effectivePlanId}
        isPaid={isPaid}
        disabled={isFormDisabled}
        onSelectTheme={handleThemeSelect}
        onRequestUpgrade={handleRequestUpgrade}
        onSeePlans={goToPlans}
      />

      <div className="flex flex-col gap-3 border-t border-line pt-5">
        <div>
          <h3 className="text-sm font-semibold text-ink">
            Animação de fundo
          </h3>
          <p className="mt-0.5 text-sm text-ink-soft">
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

      <div className="flex flex-col gap-1.5 border-t border-line pt-4">
        <label
          htmlFor={musicUrlId}
          className="text-sm font-medium text-ink-soft"
        >
          Música de fundo (link do YouTube, opcional)
        </label>
        {musicLocked ? (
          <UpgradeNotice
            currentPlanId={effectivePlanId}
            paid={isPaid}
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
              className={`rounded-lg border px-3 py-2 text-sm text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream ${
                musicUrl.trim() && !parseYoutubeVideoId(musicUrl)
                  ? "border-red-400 focus:border-red-500"
                  : "border-line focus:border-brand"
              }`}
            />
            {musicUrl.trim() && !parseYoutubeVideoId(musicUrl) ? (
              <p className="text-sm text-red-600">
                Link inválido. Cole um link do YouTube (ex: youtube.com/watch?v=... ou youtu.be/...).
              </p>
            ) : musicUrl.trim() && parseYoutubeVideoId(musicUrl) ? (
              <p className="text-sm text-emerald-700">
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
          className="rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-cream"
        >
          Voltar
        </button>
        <Button variant="primary"
          type="button"
          onClick={nav.next}

        >
          {nav.nextLabel}
        </Button>
      </div>
    </section>
  );
}
