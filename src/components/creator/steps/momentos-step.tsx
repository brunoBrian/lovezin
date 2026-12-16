"use client";

import {
  startTransition,
  useEffect,
  useRef,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import type { NarrativeArcActionState } from "@/actions/ai";
import type { UpdateStoryPatch } from "@/actions/story";
import type { StoryViewPhoto } from "@/components/story/story-view";
import { Button } from "@/components/ui/button";
import type { PlanDefinition, PlanExcess, PlanId } from "@/lib/plans";
import type { OccasionConfig } from "@/occasions";
import {
  MOMENTOS_SUB_STEPS,
  type CreatorStepId,
  type MomentosSubStep,
} from "../creator-steps";
import type { GalleryVideoInfo } from "../gallery-video-uploader";
import type { CreatorMoment, UnsavedMomentHandle } from "../moments-editor";
import { PlanExcessBanner } from "../plan-excess-banner";
import type { UploadedPhoto } from "../photo-uploader";
import { revealStepSection } from "../reveal-step-section";
import type { NarrationAudioInfo } from "../tell-by-audio-panel";
import { CartaFinal } from "./momentos/carta-final";
import { GaleriaVideo } from "./momentos/galeria-video";
import { LinhaDoTempo } from "./momentos/linha-do-tempo";

export interface MomentosStepProps {
  /** false enquanto a etapa fica montada mas oculta (outra etapa ativa). */
  active?: boolean;
  subStep: MomentosSubStep;
  onSubStepChange: (subStep: MomentosSubStep) => void;
  /** true enquanto o rascunho (storyId) ainda está sendo criado. */
  isPreparingDraft: boolean;
  maxMoments: number | null;
  momentsAtLimit: boolean;
  moments: CreatorMoment[];
  storyId: string | null;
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
  galleryPhotos: StoryViewPhoto[];
  photosAtLimit: boolean;
  /** Fotos que contam no plano (momentos + galeria), mesma conta do Pix. */
  storyPhotoCount: number;
  /** Quantas dessas fotos estão em momentos. */
  momentPhotoCount: number;
  maxPhotos: number;
  handleRemoveGalleryPhoto: (mediaId: string) => void;
  handleGalleryUploaded: (photo: UploadedPhoto) => void;
  effectivePlan: PlanDefinition;
  audioVideoLocked: boolean;
  galleryVideo: GalleryVideoInfo | null;
  handleGalleryVideoUploaded: (video: GalleryVideoInfo) => void;
  handleRemoveGalleryVideo: (mediaId: string) => void;
  epilogue: string;
  setEpilogue: Dispatch<SetStateAction<string>>;
  persistPatch: (patch: UpdateStoryPatch) => void;
  setStep: Dispatch<SetStateAction<CreatorStepId>>;
  goToPlans: () => void;
  /** Excessos do plano em vigor (mesma fonte que o checkout). */
  planExcesses: PlanExcess[];
  /** Primeiro momento (ordem exibida) fora do plano, ou null. */
  momentsOverLimitFrom: number | null;
  /** Primeira foto da galeria fora do plano, ou null. */
  galleryOverLimitFrom: number | null;
  momentDraftRef?: RefObject<UnsavedMomentHandle | null>;
}

const SUB_STEP_TITLES: Record<MomentosSubStep, string> = {
  "linha-do-tempo": "Linha do tempo",
  galeria: "Galeria e vídeo",
  carta: "Carta final",
};

const NEXT_LABELS: Record<MomentosSubStep, string> = {
  "linha-do-tempo": "Próximo: Galeria",
  galeria: "Próximo: Carta final",
  carta: "Continuar para Aparência",
};

export interface StepNavigation {
  back: () => void;
  next: () => void;
  nextLabel: string;
}

/**
 * Voltar/avançar de Momentos conforme a sub-etapa. Fonte única usada pelos
 * botões no fim da etapa (desktop) e pela barra de ações no mobile.
 */
export function getMomentosNavigation(
  subStep: MomentosSubStep,
  {
    onSubStepChange,
    setStep,
  }: {
    onSubStepChange: (subStep: MomentosSubStep) => void;
    setStep: (step: CreatorStepId) => void;
  }
): StepNavigation {
  const index = MOMENTOS_SUB_STEPS.indexOf(subStep);
  const last = MOMENTOS_SUB_STEPS.length - 1;
  return {
    back: () =>
      startTransition(() => {
        if (index === 0) setStep("para-quem");
        else onSubStepChange(MOMENTOS_SUB_STEPS[index - 1]!);
      }),
    next: () =>
      startTransition(() => {
        if (index === last) setStep("aparencia");
        else onSubStepChange(MOMENTOS_SUB_STEPS[index + 1]!);
      }),
    nextLabel: NEXT_LABELS[subStep],
  };
}

function PreparingDraft({ failed }: { failed: boolean }) {
  return failed ? (
    <p
      role="alert"
      className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800"
    >
      Não foi possível preparar seu rascunho.
    </p>
  ) : (
    <p
      role="status"
      className="rounded-lg border border-line bg-cream p-4 text-sm text-ink-soft"
    >
      Preparando seu rascunho…
    </p>
  );
}

export function MomentosStep({
  active = true,
  subStep,
  onSubStepChange,
  storyId,
  setStep,
  isPreparingDraft,
  ...props
}: MomentosStepProps) {
  const index = MOMENTOS_SUB_STEPS.indexOf(subStep);
  const position = index + 1;
  const total = MOMENTOS_SUB_STEPS.length;

  const nav = getMomentosNavigation(subStep, { onSubStepChange, setStep });

  // Troca de sub-etapa (não a primeira montagem): rola até a etapa e foca o
  // título. Com a etapa oculta, quem cuida disso é o shell ao reabri-la.
  const sectionRef = useRef<HTMLElement>(null);
  const shownSubStepRef = useRef(subStep);
  useEffect(() => {
    if (shownSubStepRef.current === subStep) return;
    shownSubStepRef.current = subStep;
    if (!active || !sectionRef.current) return;
    revealStepSection(sectionRef.current);
  }, [subStep, active]);

  return (
    <section
      ref={sectionRef}
      aria-label="Momentos"
      className="flex flex-col gap-6 rounded-2xl border border-line bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-ink-soft">
          {`Momentos · ${position} de ${total}`}
        </p>
        <div
          role="progressbar"
          aria-label="Progresso em Momentos"
          aria-valuemin={0}
          aria-valuenow={position}
          aria-valuemax={total}
          className="h-1.5 w-full overflow-hidden rounded-full bg-line"
        >
          <div
            className="h-full rounded-full bg-brand transition-[width]"
            style={{ width: `${(position / total) * 100}%` }}
          />
        </div>
        <h2
          tabIndex={-1}
          className="font-[family-name:var(--font-brand)] text-2xl font-semibold text-ink focus:outline-none"
        >
          {SUB_STEP_TITLES[subStep]}
        </h2>
      </div>

      <PlanExcessBanner
        planId={props.effectivePlanId}
        excesses={props.planExcesses}
        onSeePlans={props.goToPlans}
      />

      {/* As três sub-etapas ficam montadas (inativas com `hidden`) para não
          descartar rascunhos locais nem uploads em andamento. */}
      <div hidden={subStep !== "linha-do-tempo"}>
        {storyId ? (
          <LinhaDoTempo
            storyId={storyId}
            maxMoments={props.maxMoments}
            momentsAtLimit={props.momentsAtLimit}
            moments={props.moments}
            isFormDisabled={props.isFormDisabled}
            setMagicDraftOpen={props.setMagicDraftOpen}
            occasion={props.occasion}
            mode={props.mode}
            effectivePlanId={props.effectivePlanId}
            isPaid={props.isPaid}
            setMoments={props.setMoments}
            handleRequestUpgrade={props.handleRequestUpgrade}
            tellByAudioLocked={props.tellByAudioLocked}
            narrationAudio={props.narrationAudio}
            setNarrationAudio={props.setNarrationAudio}
            handleAddMomentFromNarration={props.handleAddMomentFromNarration}
            arcLocked={props.arcLocked}
            arcDispatch={props.arcDispatch}
            arcToneId={props.arcToneId}
            isGeneratingArc={props.isGeneratingArc}
            arcTone={props.arcTone}
            setArcTone={props.setArcTone}
            arcState={props.arcState}
            goToPlans={props.goToPlans}
            overLimitFrom={props.momentsOverLimitFrom}
            momentDraftRef={props.momentDraftRef}
          />
        ) : (
          <PreparingDraft failed={!isPreparingDraft} />
        )}
      </div>

      <div hidden={subStep !== "galeria"}>
        {storyId ? (
          <GaleriaVideo
            storyId={storyId}
            isFormDisabled={props.isFormDisabled}
            mode={props.mode}
            effectivePlanId={props.effectivePlanId}
            isPaid={props.isPaid}
            effectivePlan={props.effectivePlan}
            handleRequestUpgrade={props.handleRequestUpgrade}
            galleryPhotos={props.galleryPhotos}
            photosAtLimit={props.photosAtLimit}
            storyPhotoCount={props.storyPhotoCount}
            momentPhotoCount={props.momentPhotoCount}
            maxPhotos={props.maxPhotos}
            handleRemoveGalleryPhoto={props.handleRemoveGalleryPhoto}
            handleGalleryUploaded={props.handleGalleryUploaded}
            audioVideoLocked={props.audioVideoLocked}
            galleryVideo={props.galleryVideo}
            handleGalleryVideoUploaded={props.handleGalleryVideoUploaded}
            handleRemoveGalleryVideo={props.handleRemoveGalleryVideo}
            goToPlans={props.goToPlans}
            overLimitFrom={props.galleryOverLimitFrom}
          />
        ) : (
          <PreparingDraft failed={!isPreparingDraft} />
        )}
      </div>

      <div hidden={subStep !== "carta"}>
        <CartaFinal
          storyId={storyId}
          tones={props.occasion.ai.tones}
          epilogue={props.epilogue}
          setEpilogue={props.setEpilogue}
          persistPatch={props.persistPatch}
          isFormDisabled={props.isFormDisabled}
        />
      </div>

      {/* No mobile a MobileActionBar assume estes botões. */}
      <div className="hidden items-center justify-between gap-3 lg:flex">
        <Button variant="secondary" onClick={nav.back}>
          Voltar
        </Button>
        <Button onClick={nav.next}>{nav.nextLabel}</Button>
      </div>
    </section>
  );
}
