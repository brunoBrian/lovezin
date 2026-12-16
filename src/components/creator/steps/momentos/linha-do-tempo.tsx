"use client";

import {
  startTransition,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import type { NarrativeArcActionState } from "@/actions/ai";
import { Button } from "@/components/ui/button";
import { PLANS, type PlanId } from "@/lib/plans";
import type { OccasionConfig } from "@/occasions";
import { CreatorHelpStrip } from "../../creator-help-strip";
import {
  MomentsEditor,
  type CreatorMoment,
  type UnsavedMomentHandle,
} from "../../moments-editor";
import {
  TellByAudioPanel,
  type NarrationAudioInfo,
} from "../../tell-by-audio-panel";
import { UpgradeNotice } from "../../upgrade-notice";
import { FreeTextTimelinePanel } from "./free-text-timeline-panel";
import { HelpDialog } from "./help-dialog";
import { NarrativeArcPanel } from "./narrative-arc-panel";

export interface LinhaDoTempoProps {
  storyId: string;
  maxMoments: number | null;
  momentsAtLimit: boolean;
  moments: CreatorMoment[];
  isFormDisabled: boolean;
  setMagicDraftOpen: Dispatch<SetStateAction<boolean>>;
  occasion: OccasionConfig;
  mode: "create" | "edit";
  effectivePlanId: PlanId;
  isPaid: boolean;
  setMoments: Dispatch<SetStateAction<CreatorMoment[]>>;
  handleRequestUpgrade: (targetPlan: PlanId) => void;
  tellByAudioLocked: boolean;
  narrationAudio: NarrationAudioInfo | null;
  setNarrationAudio: Dispatch<SetStateAction<NarrationAudioInfo | null>>;
  handleAddMomentFromNarration: (text: string) => Promise<void>;
  arcLocked: boolean;
  arcDispatch: (payload: FormData) => void;
  arcToneId: string;
  isGeneratingArc: boolean;
  arcTone: string;
  setArcTone: Dispatch<SetStateAction<string>>;
  arcState: NarrativeArcActionState;
  goToPlans: () => void;
  /** Momentos com índice ≥ este valor ficam marcados como fora do plano. */
  overLimitFrom?: number | null;
  momentDraftRef?: RefObject<UnsavedMomentHandle | null>;
}

type HelpPanel = "audio" | "arc" | "freetext" | null;

export function LinhaDoTempo({
  storyId,
  maxMoments,
  momentsAtLimit,
  moments,
  isFormDisabled,
  setMagicDraftOpen,
  occasion,
  mode,
  effectivePlanId,
  isPaid,
  setMoments,
  handleRequestUpgrade,
  tellByAudioLocked,
  narrationAudio,
  setNarrationAudio,
  handleAddMomentFromNarration,
  arcLocked,
  arcDispatch,
  arcToneId,
  isGeneratingArc,
  arcTone,
  setArcTone,
  arcState,
  goToPlans,
  overLimitFrom = null,
  momentDraftRef,
}: LinhaDoTempoProps) {
  const [helpPanel, setHelpPanel] = useState<HelpPanel>(null);
  const [audioBusy, setAudioBusy] = useState(false);

  const upgradeAction = (
    <Button variant="secondary" onClick={() => handleRequestUpgrade("completo")}>
      {mode === "edit" ? "Fazer upgrade" : "Trocar para Completo"}
    </Button>
  );

  function seePlans() {
    setHelpPanel(null);
    goToPlans();
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-sm text-ink-soft">
          Adicione lembranças, fotos e reorganize na ordem que preferir.
        </p>
        {maxMoments !== null ? (
          <p
            className={`mt-0.5 text-sm font-medium ${momentsAtLimit ? "text-amber-700" : "text-ink-soft"}`}
          >
            {moments.length}/{maxMoments} momentos
          </p>
        ) : null}
      </div>

      <CreatorHelpStrip
        onMagicDraft={
          isFormDisabled
            ? undefined
            : () => startTransition(() => setMagicDraftOpen(true))
        }
        onFreeTextTimeline={
          isFormDisabled ? undefined : () => setHelpPanel("freetext")
        }
        onTellByAudio={() => setHelpPanel("audio")}
        onNarrativeArc={isFormDisabled ? undefined : () => setHelpPanel("arc")}
        locked={{ tellByAudio: tellByAudioLocked, arc: arcLocked }}
      />

      <MomentsEditor
        storyId={storyId}
        moments={moments}
        suggestions={occasion.momentSuggestions}
        tones={occasion.ai.tones}
        mode={mode}
        paidPlanId={effectivePlanId}
        maxMoments={maxMoments}
        disabled={isFormDisabled}
        onMomentsChange={(next) => startTransition(() => setMoments(next))}
        onRequestUpgrade={handleRequestUpgrade}
        overLimitFrom={overLimitFrom}
        planName={PLANS[effectivePlanId].name}
        draftRef={momentDraftRef}
      />

      <HelpDialog
        open={helpPanel === "audio"}
        onOpenChange={(open) => setHelpPanel(open ? "audio" : null)}
        title="Conte por áudio"
        preventDismiss={audioBusy && !tellByAudioLocked}
      >
        {tellByAudioLocked ? (
          <UpgradeNotice
            currentPlanId={effectivePlanId}
            paid={isPaid}
            feature="Conte por Áudio"
            requiredPlanId="completo"
            description="Conte por Áudio faz parte dos planos Completo e Inesquecível."
            onSeePlans={seePlans}
            action={upgradeAction}
          />
        ) : (
          <TellByAudioPanel
            storyId={storyId}
            tones={occasion.ai.tones}
            mode={mode}
            paidPlanId={effectivePlanId}
            initialAudio={narrationAudio}
            disabled={isFormDisabled}
            onAudioChange={(next) =>
              startTransition(() => setNarrationAudio(next))
            }
            onAddMomentFromText={handleAddMomentFromNarration}
            onRequestUpgrade={handleRequestUpgrade}
            onBusyChange={setAudioBusy}
          />
        )}
      </HelpDialog>

      <HelpDialog
        open={helpPanel === "freetext"}
        onOpenChange={(open) => setHelpPanel(open ? "freetext" : null)}
        title="Transformar texto solto em Linha do Tempo"
      >
        <FreeTextTimelinePanel
          storyId={storyId}
          tones={occasion.ai.tones}
          disabled={isFormDisabled}
          onMomentsGenerated={(created) => {
            startTransition(() => {
              setMoments((prev) => [
                ...prev,
                ...created.map((m) => ({
                  id: m.id,
                  position: m.position,
                  kind: "STANDARD" as const,
                  title: m.title,
                  text: m.text,
                  date: m.date ?? null,
                  transition: null,
                  photoUrl: null,
                  photoMediaId: null,
                })),
              ]);
              setHelpPanel(null);
            });
          }}
        />
      </HelpDialog>

      <HelpDialog
        open={helpPanel === "arc"}
        onOpenChange={(open) => setHelpPanel(open ? "arc" : null)}
        title="Arco narrativo com IA"
      >
        {arcLocked ? (
          <UpgradeNotice
            currentPlanId={effectivePlanId}
            paid={isPaid}
            feature="Arco narrativo com IA"
            requiredPlanId="completo"
            description="Arco narrativo com IA faz parte dos planos Completo e Inesquecível."
            onSeePlans={seePlans}
            action={upgradeAction}
          />
        ) : (
          <NarrativeArcPanel
            storyId={storyId}
            occasion={occasion}
            momentCount={moments.length}
            isFormDisabled={isFormDisabled}
            arcDispatch={arcDispatch}
            arcToneId={arcToneId}
            isGeneratingArc={isGeneratingArc}
            arcTone={arcTone}
            setArcTone={setArcTone}
            arcState={arcState}
          />
        )}
      </HelpDialog>
    </div>
  );
}
