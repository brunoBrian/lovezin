"use client";

import { Lock, Sparkles, Trash2 } from "lucide-react";
import { startTransition, type Dispatch, type SetStateAction } from "react";
import type { NarrativeArcActionState } from "@/actions/ai";
import type { UpdateStoryPatch } from "@/actions/story";
import type { StoryViewPhoto } from "@/components/story/story-view";
import { ExpandableImage } from "@/components/ui/expandable-image";
import type { PlanDefinition, PlanId } from "@/lib/plans";
import type { OccasionConfig } from "@/occasions";
import type { CreatorStepId } from "../creator-steps";
import {
  GalleryVideoUploader,
  type GalleryVideoInfo,
} from "../gallery-video-uploader";
import { MomentsEditor, type CreatorMoment } from "../moments-editor";
import { PhotoUploader, type UploadedPhoto } from "../photo-uploader";
import {
  TellByAudioPanel,
  type NarrationAudioInfo,
} from "../tell-by-audio-panel";

export interface MomentosStepProps {
  maxMoments: number | null;
  momentsAtLimit: boolean;
  moments: CreatorMoment[];
  storyId: string | null;
  isFormDisabled: boolean;
  setMagicDraftOpen: Dispatch<SetStateAction<boolean>>;
  occasion: OccasionConfig;
  mode: "create" | "edit";
  effectivePlanId: PlanId;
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
}

export function MomentosStep({
  maxMoments,
  momentsAtLimit,
  moments,
  storyId,
  isFormDisabled,
  setMagicDraftOpen,
  occasion,
  mode,
  effectivePlanId,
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
  galleryPhotos,
  photosAtLimit,
  maxPhotos,
  handleRemoveGalleryPhoto,
  handleGalleryUploaded,
  effectivePlan,
  audioVideoLocked,
  galleryVideo,
  handleGalleryVideoUploaded,
  handleRemoveGalleryVideo,
  epilogue,
  setEpilogue,
  persistPatch,
  setStep,
}: MomentosStepProps) {
  return (
    <section
      aria-label="Momentos"
      className="flex flex-col gap-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-neutral-900">
            Linha do tempo
          </h2>
          <p className="mt-1 text-xs text-neutral-600">
            Adicione lembranças, fotos e reorganize na ordem que preferir.
          </p>
          {maxMoments !== null ? (
            <p className={`mt-0.5 text-xs font-medium ${momentsAtLimit ? "text-amber-700" : "text-neutral-500"}`}>
              {moments.length}/{maxMoments} momentos
            </p>
          ) : null}
        </div>
        {storyId && !isFormDisabled ? (
          <button
            type="button"
            disabled={isFormDisabled}
            onClick={() => startTransition(() => setMagicDraftOpen(true))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
            Rascunho mágico em 60s
          </button>
        ) : null}
      </div>

      {storyId ? (
        <MomentsEditor
          storyId={storyId}
          moments={moments}
          suggestions={occasion.momentSuggestions}
          tones={occasion.ai.tones}
          mode={mode}
          paidPlanId={effectivePlanId}
          maxMoments={maxMoments}
          disabled={isFormDisabled}
          onMomentsChange={(next) =>
            startTransition(() => setMoments(next))
          }
          onRequestUpgrade={handleRequestUpgrade}
        />
      ) : null}

      {storyId && tellByAudioLocked ? (
        <section
          aria-label="Conte por áudio"
          className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4"
        >
          <div className="flex items-start gap-2">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-amber-950">Conte por Áudio</h3>
              <p className="mt-0.5 text-xs text-amber-900">
                Disponível nos planos Completo e Inesquecível.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleRequestUpgrade("completo")}
            className="self-start inline-flex min-h-10 items-center rounded-md bg-amber-900 px-4 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-1 text-xs font-semibold text-white hover:bg-amber-800"
          >
            {mode === "edit" ? "Fazer upgrade" : "Trocar para Completo"}
          </button>
        </section>
      ) : storyId ? (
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
        />
      ) : null}

      {storyId && !isFormDisabled && arcLocked ? (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
          <div className="flex items-start gap-2">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-amber-950">Arco narrativo com IA</h3>
              <p className="mt-0.5 text-xs text-amber-900">
                Disponível nos planos Completo e Inesquecível.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleRequestUpgrade("completo")}
            className="self-start inline-flex min-h-10 items-center rounded-md bg-amber-900 px-4 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-1 text-xs font-semibold text-white hover:bg-amber-800"
          >
            {mode === "edit" ? "Fazer upgrade" : "Trocar para Completo"}
          </button>
        </div>
      ) : storyId && !isFormDisabled ? (
        <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
          <div>
            <h3 className="text-sm font-semibold text-neutral-900">
              Arco narrativo com IA
            </h3>
            <p className="mt-0.5 text-xs text-neutral-600">
              Gere abertura, frases de transição entre os momentos e
              fecho para conectar toda a sua história.
            </p>
          </div>

          <form
            action={arcDispatch}
            className="flex flex-wrap items-end justify-between gap-3"
          >
            <input type="hidden" name="storyId" value={storyId} />
            {occasion.ai.tones.length > 0 ? (
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={arcToneId}
                  className="text-xs font-medium text-neutral-700"
                >
                  Tom do arco narrativo
                </label>
                <select
                  id={arcToneId}
                  name="toneId"
                  disabled={isFormDisabled || isGeneratingArc}
                  value={arcTone}
                  onChange={(e) => setArcTone(e.target.value)}
                  className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
                >
                  {occasion.ai.tones.map((tone) => (
                    <option key={tone.id} value={tone.id}>
                      {tone.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={
                isFormDisabled || isGeneratingArc || moments.length < 2
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {isGeneratingArc
                ? "Gerando arco narrativo..."
                : "Gerar abertura, transições e fecho"}
            </button>
          </form>

          {moments.length < 2 ? (
            <p className="text-xs text-neutral-500">
              Adicione pelo menos 2 momentos para gerar o arco
              narrativo.
            </p>
          ) : null}

          <div aria-live="polite">
            {arcState.status === "success" ? (
              <p
                role="status"
                className="text-xs font-medium text-emerald-700"
              >
                Abertura, transições e fecho atualizados na sua
                história.
              </p>
            ) : arcState.status === "unavailable" ? (
              <p
                role="status"
                className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900"
              >
                {arcState.message}
              </p>
            ) : arcState.status === "quota_exceeded" ||
              arcState.status === "error" ? (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-medium text-red-800"
              >
                {arcState.message}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {storyId && (!isFormDisabled || galleryPhotos.length > 0) ? (
        <div className="flex flex-col gap-3 border-t border-neutral-200 pt-4">
          <div className="flex items-baseline justify-between">
            <h3 className="text-sm font-semibold text-neutral-900">
              Galeria de fotos (opcional)
            </h3>
            <span className={`text-xs font-medium ${photosAtLimit ? "text-amber-700" : "text-neutral-500"}`}>
              {galleryPhotos.length}/{maxPhotos}
            </span>
          </div>
          {galleryPhotos.length > 0 ? (
            <ul
              aria-label="Fotos da galeria"
              className="grid grid-cols-2 gap-3 sm:grid-cols-3"
            >
              {galleryPhotos.map((photo, idx) => (
                <li
                  key={photo.id}
                  className="relative aspect-[4/3] overflow-hidden rounded-lg border border-neutral-200 bg-neutral-100"
                >
                  <ExpandableImage
                    src={photo.url}
                    alt={photo.alt ?? `Foto da galeria ${idx + 1}`}
                    unoptimized={
                      photo.url.startsWith("blob:") ||
                      photo.url.startsWith("data:")
                    }
                    sizes="(max-width: 640px) 50vw, 200px"
                  />
                  {!isFormDisabled ? (
                    <button
                      type="button"
                      aria-label={`Remover foto ${idx + 1} da galeria`}
                      onClick={() => handleRemoveGalleryPhoto(photo.id)}
                      className="absolute right-1.5 top-1.5 inline-flex h-10 w-10 items-center justify-center rounded-md bg-white/90 text-red-700 shadow-xs transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-1"
                    >
                      <Trash2
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      <span className="sr-only">Remover foto</span>
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          {!isFormDisabled && !photosAtLimit ? (
            <PhotoUploader
              storyId={storyId}
              role="GALLERY"
              multiple
              maxFiles={maxPhotos - galleryPhotos.length}
              label="Adicionar fotos à galeria"
              onUploaded={handleGalleryUploaded}
            />
          ) : !isFormDisabled && photosAtLimit ? (
            <p className="text-xs text-amber-700">
              Limite de {maxPhotos} fotos atingido para o plano {effectivePlan.name}.
            </p>
          ) : null}
        </div>
      ) : null}

      {storyId && audioVideoLocked ? (
        <div className="flex flex-col gap-3 border-t border-neutral-200 pt-4">
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-amber-950">Vídeo</h3>
              <p className="mt-0.5 text-xs text-amber-900">
                Disponível nos planos Completo e Inesquecível.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleRequestUpgrade("completo")}
            className="self-start inline-flex min-h-10 items-center rounded-md bg-amber-900 px-4 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-1 text-xs font-semibold text-white hover:bg-amber-800"
          >
            {mode === "edit" ? "Fazer upgrade" : "Trocar para Completo"}
          </button>
        </div>
      ) : storyId && (!isFormDisabled || galleryVideo) ? (
        <div className="flex flex-col gap-3 border-t border-neutral-200 pt-4">
          <h3 className="text-sm font-semibold text-neutral-900">
            Vídeo (opcional)
          </h3>
          <p className="text-xs text-neutral-500">
            Adicione 1 vídeo de até 1 minuto à sua história.
          </p>
          <GalleryVideoUploader
            storyId={storyId}
            currentVideo={galleryVideo}
            disabled={isFormDisabled}
            onUploaded={handleGalleryVideoUploaded}
            onRemoved={handleRemoveGalleryVideo}
          />
        </div>
      ) : null}

      {/* Carta final guiada */}
      <div className="flex flex-col gap-3 border-t border-neutral-200 pt-4">
        <div>
          <h3 className="text-sm font-semibold text-neutral-900">
            Carta final
          </h3>
          <p className="mt-1 text-xs text-neutral-500">
            Escreva a mensagem que fecha a história. Pense no que você
            gostaria que a pessoa sentisse ao terminar de ler.
          </p>
        </div>
        <div className="flex flex-col gap-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
          <p className="text-xs font-medium text-neutral-600">
            Inspiração para sua carta:
          </p>
          <ul className="flex flex-col gap-1 text-xs text-neutral-500">
            <li>• O que você mais quer que essa pessoa saiba?</li>
            <li>• O que vocês viveram que mais marcou você?</li>
            <li>• Como você imagina o futuro de vocês?</li>
          </ul>
        </div>
        <textarea
          rows={5}
          disabled={isFormDisabled}
          value={epilogue}
          onChange={(e) => setEpilogue(e.target.value)}
          onBlur={() =>
            persistPatch({ epilogue: epilogue.trim() || null })
          }
          placeholder="Escreva sua carta final aqui..."
          className="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
        />
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => startTransition(() => setStep("para-quem"))}
          className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100"
        >
          Voltar
        </button>
        <button
          type="button"
          onClick={() => startTransition(() => setStep("aparencia"))}
          className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800"
        >
          Continuar para Aparência
        </button>
      </div>
    </section>
  );
}
