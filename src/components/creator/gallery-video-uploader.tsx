"use client";

import { Check, Trash2, Video } from "lucide-react";
import { startTransition, useId, useRef, useState } from "react";
import { registerMediaAction, requestUploadUrlAction } from "@/actions/story";

export const MAX_GALLERY_VIDEO_DURATION_SEC = 60;
export const MAX_GALLERY_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

export interface GalleryVideoInfo {
  mediaId: string;
  url: string;
  storageKey: string;
}

export interface GalleryVideoUploaderProps {
  storyId: string;
  currentVideo: GalleryVideoInfo | null;
  disabled?: boolean;
  onUploaded?: (video: GalleryVideoInfo) => void;
  onRemoved?: (mediaId: string) => void;
}

async function getVideoDurationSec(file: File): Promise<number | null> {
  if (
    typeof document === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return null;
  }

  const objectUrl = URL.createObjectURL(file);
  return new Promise<number | null>((resolve) => {
    const el = document.createElement("video");
    el.preload = "metadata";

    const cleanup = () => {
      el.onloadedmetadata = null;
      el.onerror = null;
      el.src = "";
      if (typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(objectUrl);
      }
    };

    el.onloadedmetadata = () => {
      const duration = el.duration;
      cleanup();
      resolve(Number.isFinite(duration) && duration > 0 ? duration : null);
    };

    el.onerror = () => {
      cleanup();
      resolve(null);
    };

    el.src = objectUrl;
  });
}

export function GalleryVideoUploader({
  storyId,
  currentVideo,
  disabled = false,
  onUploaded,
  onRemoved,
}: GalleryVideoUploaderProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || uploading || disabled) return;

    if (file.size <= 0) {
      startTransition(() => setError("O arquivo selecionado está vazio."));
      return;
    }

    if (file.size > MAX_GALLERY_VIDEO_BYTES) {
      const maxMb = Math.round(MAX_GALLERY_VIDEO_BYTES / (1024 * 1024));
      startTransition(() =>
        setError(`O vídeo excede o limite máximo de ${maxMb} MB.`)
      );
      return;
    }

    startTransition(() => {
      setError(null);
      setSuccessMessage(null);
      setUploading(true);
    });

    try {
      const duration = await getVideoDurationSec(file);

      if (
        duration === null ||
        !Number.isFinite(duration) ||
        duration <= 0
      ) {
        startTransition(() => {
          setError(
            "Não foi possível ler a duração do vídeo. Escolha um arquivo válido."
          );
          setUploading(false);
        });
        return;
      }

      if (duration > MAX_GALLERY_VIDEO_DURATION_SEC) {
        startTransition(() => {
          setError(
            `O vídeo deve ter no máximo ${MAX_GALLERY_VIDEO_DURATION_SEC} segundos (1 minuto).`
          );
          setUploading(false);
        });
        return;
      }

      const roundedDuration = Math.min(
        MAX_GALLERY_VIDEO_DURATION_SEC,
        Math.max(1, Math.round(duration))
      );

      const mimeType = file.type || "video/mp4";

      const urlResult = await requestUploadUrlAction(storyId, {
        mimeType,
        sizeBytes: file.size,
        role: "GALLERY_VIDEO",
      });

      if (!urlResult.ok) {
        startTransition(() => {
          setError(urlResult.error);
          setUploading(false);
        });
        return;
      }

      const { uploadUrl, storageKey, requiredHeaders } = urlResult.data;

      const putResponse = await fetch(uploadUrl, {
        method: "PUT",
        headers: requiredHeaders,
        body: file,
      });

      if (!putResponse.ok) {
        throw new Error("Falha ao enviar o vídeo para o armazenamento.");
      }

      const regResult = await registerMediaAction(storyId, {
        storageKey,
        kind: "VIDEO",
        mimeType,
        sizeBytes: file.size,
        role: "GALLERY_VIDEO",
        durationSec: roundedDuration,
      });

      if (!regResult.ok) {
        startTransition(() => {
          setError(regResult.error);
          setUploading(false);
        });
        return;
      }

      let localUrl = "";
      if (typeof URL.createObjectURL === "function") {
        try {
          localUrl = URL.createObjectURL(file);
        } catch {
          localUrl = "";
        }
      }

      onUploaded?.({
        mediaId: regResult.data.mediaId,
        url: localUrl,
        storageKey,
      });

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      startTransition(() => {
        setUploading(false);
        setSuccessMessage("Vídeo enviado com sucesso.");
      });
    } catch (err) {
      startTransition(() => {
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível enviar o vídeo. Tente novamente."
        );
        setUploading(false);
      });
    }
  }

  if (currentVideo) {
    return (
      <div className="flex flex-col gap-2.5">
        <div className="overflow-hidden rounded-lg border border-neutral-200 bg-black/90">
          <video
            controls
            playsInline
            preload="metadata"
            src={currentVideo.url}
            aria-label="Vídeo da galeria"
            className="max-h-56 w-full"
          />
        </div>
        {!disabled ? (
          <button
            type="button"
            onClick={() => onRemoved?.(currentVideo.mediaId)}
            className="inline-flex items-center gap-1.5 self-start rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 shadow-xs transition hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Remover vídeo
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <label
        htmlFor={inputId}
        className="inline-flex cursor-pointer items-center gap-1.5 self-start rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 shadow-xs transition hover:bg-neutral-100"
      >
        <Video className="h-3.5 w-3.5" aria-hidden="true" />
        <span>
          {uploading ? "Enviando..." : "Enviar vídeo (até 1 min / 50 MB)"}
        </span>
      </label>
      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        disabled={disabled || uploading}
        onChange={(e) => void handleFileChange(e)}
        className="sr-only"
      />

      {successMessage ? (
        <span
          role="status"
          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700"
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          {successMessage}
        </span>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
