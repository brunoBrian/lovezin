"use client";

import { Trash2 } from "lucide-react";
import type { StoryViewPhoto } from "@/components/story/story-view";
import { Button } from "@/components/ui/button";
import { ExpandableImage } from "@/components/ui/expandable-image";
import type { PlanDefinition, PlanId } from "@/lib/plans";
import {
  GalleryVideoUploader,
  type GalleryVideoInfo,
} from "../../gallery-video-uploader";
import { PhotoUploader, type UploadedPhoto } from "../../photo-uploader";
import { OverLimitBadge } from "../../plan-excess-banner";
import { UpgradeNotice } from "../../upgrade-notice";

export interface GaleriaVideoProps {
  storyId: string;
  isFormDisabled: boolean;
  mode: "create" | "edit";
  effectivePlanId: PlanId;
  isPaid: boolean;
  effectivePlan: PlanDefinition;
  handleRequestUpgrade: (targetPlan: PlanId) => void;
  galleryPhotos: StoryViewPhoto[];
  photosAtLimit: boolean;
  /** Fotos que contam no plano (momentos + galeria), mesma conta do Pix. */
  storyPhotoCount: number;
  /** Quantas dessas fotos estão em momentos. */
  momentPhotoCount: number;
  maxPhotos: number;
  handleRemoveGalleryPhoto: (mediaId: string) => void;
  handleGalleryUploaded: (photo: UploadedPhoto) => void;
  audioVideoLocked: boolean;
  galleryVideo: GalleryVideoInfo | null;
  handleGalleryVideoUploaded: (video: GalleryVideoInfo) => void;
  handleRemoveGalleryVideo: (mediaId: string) => void;
  goToPlans: () => void;
  /** Fotos da galeria com índice ≥ este valor ficam marcadas como fora do plano. */
  overLimitFrom?: number | null;
}

export function GaleriaVideo({
  storyId,
  isFormDisabled,
  mode,
  effectivePlanId,
  isPaid,
  effectivePlan,
  handleRequestUpgrade,
  galleryPhotos,
  photosAtLimit,
  storyPhotoCount,
  momentPhotoCount,
  maxPhotos,
  handleRemoveGalleryPhoto,
  handleGalleryUploaded,
  audioVideoLocked,
  galleryVideo,
  handleGalleryVideoUploaded,
  handleRemoveGalleryVideo,
  goToPlans,
  overLimitFrom = null,
}: GaleriaVideoProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-sm font-semibold text-ink">
            Galeria de fotos (opcional)
          </h3>
          <span
            className={`text-sm font-medium ${photosAtLimit ? "text-amber-700" : "text-ink-soft"}`}
          >
            {`${storyPhotoCount} de ${maxPhotos} fotos`}
            {momentPhotoCount > 0 ? " (inclui fotos dos momentos)" : null}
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
                className="relative aspect-[4/3] overflow-hidden rounded-lg border border-line bg-cream"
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
                {overLimitFrom !== null && idx >= overLimitFrom ? (
                  <span className="absolute bottom-1.5 left-1.5">
                    <OverLimitBadge planName={effectivePlan.name} />
                  </span>
                ) : null}
                {!isFormDisabled ? (
                  <button
                    type="button"
                    aria-label={`Remover foto ${idx + 1} da galeria`}
                    onClick={() => handleRemoveGalleryPhoto(photo.id)}
                    className="absolute right-1.5 top-1.5 inline-flex h-11 w-11 items-center justify-center rounded-md bg-white/90 text-red-700 shadow-xs transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span className="sr-only">Remover foto</span>
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : isFormDisabled ? (
          <p className="text-sm text-ink-soft">Nenhuma foto na galeria.</p>
        ) : null}
        {!isFormDisabled && !photosAtLimit ? (
          <PhotoUploader
            storyId={storyId}
            role="GALLERY"
            multiple
            maxFiles={Math.max(0, maxPhotos - storyPhotoCount)}
            label="Adicionar fotos à galeria"
            onUploaded={handleGalleryUploaded}
          />
        ) : !isFormDisabled && photosAtLimit ? (
          <p className="text-sm text-amber-700">
            Limite de {maxPhotos} fotos atingido para o plano{" "}
            {effectivePlan.name}.
          </p>
        ) : null}
      </div>

      {audioVideoLocked ? (
        <UpgradeNotice
          currentPlanId={effectivePlanId}
          paid={isPaid}
          feature="Vídeo"
          requiredPlanId="completo"
          description="Vídeo faz parte dos planos Completo e Inesquecível."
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
      ) : !isFormDisabled || galleryVideo ? (
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <h3 className="text-sm font-semibold text-ink">Vídeo (opcional)</h3>
          <p className="text-sm text-ink-soft">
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
    </div>
  );
}
