"use client";

import { Check, Mic, Square, Upload, Video } from "lucide-react";
import { startTransition, useEffect, useId, useRef, useState } from "react";
import { registerMediaAction, requestUploadUrlAction } from "@/actions/story";

export const MAX_AUDIO_DURATION_SEC = 120;
export const MAX_VIDEO_DURATION_SEC = 30;
export const MAX_AUDIO_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_VIDEO_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export interface UploadedMomentMedia {
  mediaId: string;
  kind: "AUDIO" | "VIDEO";
  url: string;
  storageKey: string;
  durationSec: number | null;
}

export interface MediaMomentUploaderProps {
  storyId: string;
  momentId: string;
  kind: "AUDIO" | "VIDEO";
  disabled?: boolean;
  label?: string;
  onUploaded?: (media: UploadedMomentMedia) => void;
  /** Optional override for reading media duration in seconds (for deterministic tests). */
  getMediaDurationSec?: (
    file: File | Blob,
    kind: "AUDIO" | "VIDEO"
  ) => Promise<number | null>;
}

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === "undefined") {
    return "audio/webm";
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const mime of candidates) {
    if (
      typeof MediaRecorder.isTypeSupported === "function" &&
      MediaRecorder.isTypeSupported(mime)
    ) {
      return mime;
    }
  }
  return "audio/webm";
}

function formatSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

async function defaultGetMediaDurationSec(
  file: File | Blob,
  kind: "AUDIO" | "VIDEO"
): Promise<number | null> {
  if (
    typeof document === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return null;
  }

  const objectUrl = URL.createObjectURL(file);
  return new Promise<number | null>((resolve) => {
    const el = document.createElement(kind === "AUDIO" ? "audio" : "video");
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

export function MediaMomentUploader({
  storyId,
  momentId,
  kind,
  disabled = false,
  label,
  onUploaded,
  getMediaDurationSec = defaultGetMediaDurationSec,
}: MediaMomentUploaderProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef<number>(0);

  const canRecordInBrowser =
    kind === "AUDIO" &&
    typeof window !== "undefined" &&
    typeof MediaRecorder !== "undefined" &&
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
      }
    };
  }, []);

  async function validateAndUpload(
    fileOrBlob: File | Blob,
    knownDurationSec: number | null
  ) {
    if (uploading || disabled) return;

    const maxBytes =
      kind === "AUDIO" ? MAX_AUDIO_UPLOAD_BYTES : MAX_VIDEO_UPLOAD_BYTES;
    const maxDurationSec =
      kind === "AUDIO" ? MAX_AUDIO_DURATION_SEC : MAX_VIDEO_DURATION_SEC;

    if (fileOrBlob.size <= 0) {
      startTransition(() => {
        setError("O arquivo selecionado está vazio.");
      });
      return;
    }

    if (fileOrBlob.size > maxBytes) {
      const maxMb = Math.round(maxBytes / (1024 * 1024));
      startTransition(() => {
        setError(
          kind === "VIDEO"
            ? `O vídeo excede o limite máximo de ${maxMb} MB.`
            : `O áudio excede o limite máximo de ${maxMb} MB.`
        );
      });
      return;
    }

    startTransition(() => {
      setError(null);
      setSuccessMessage(null);
      setUploading(true);
    });

    try {
      const measuredDuration =
        knownDurationSec !== null
          ? knownDurationSec
          : await getMediaDurationSec(fileOrBlob, kind);

      if (
        measuredDuration === null ||
        !Number.isFinite(measuredDuration) ||
        measuredDuration <= 0
      ) {
        startTransition(() => {
          setError(
            kind === "VIDEO"
              ? "Não foi possível ler a duração do vídeo. Escolha um arquivo válido."
              : "Não foi possível ler a duração do áudio. Escolha um arquivo válido."
          );
          setUploading(false);
        });
        return;
      }

      if (measuredDuration > maxDurationSec) {
        startTransition(() => {
          setError(
            kind === "VIDEO"
              ? `O vídeo deve ter no máximo ${MAX_VIDEO_DURATION_SEC} segundos.`
              : `O áudio deve ter no máximo 2 minutos (${MAX_AUDIO_DURATION_SEC} segundos).`
          );
          setUploading(false);
        });
        return;
      }

      const roundedDuration = Math.min(
        maxDurationSec,
        Math.max(1, Math.round(measuredDuration))
      );

      const fallbackMime = kind === "AUDIO" ? "audio/webm" : "video/mp4";
      const mimeType = fileOrBlob.type || fallbackMime;

      const urlResult = await requestUploadUrlAction(storyId, {
        mimeType,
        sizeBytes: fileOrBlob.size,
        role: "MOMENT",
        momentId,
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
        body: fileOrBlob,
      });

      if (!putResponse.ok) {
        throw new Error(
          kind === "VIDEO"
            ? "Falha ao enviar o vídeo para o armazenamento."
            : "Falha ao enviar o áudio para o armazenamento."
        );
      }

      const regResult = await registerMediaAction(storyId, {
        storageKey,
        kind,
        mimeType,
        sizeBytes: fileOrBlob.size,
        role: "MOMENT",
        momentId,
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
          localUrl = URL.createObjectURL(fileOrBlob);
        } catch {
          localUrl = "";
        }
      }

      onUploaded?.({
        mediaId: regResult.data.mediaId,
        kind,
        url: localUrl,
        storageKey,
        durationSec: roundedDuration,
      });

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      startTransition(() => {
        setUploading(false);
        setSuccessMessage(
          kind === "VIDEO"
            ? "Vídeo enviado com sucesso."
            : "Áudio enviado com sucesso."
        );
      });
    } catch (err) {
      startTransition(() => {
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível enviar a mídia. Tente novamente."
        );
        setUploading(false);
      });
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    void validateAndUpload(file, null);
  }

  function stopRecording() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    startTransition(() => {
      setIsRecording(false);
    });
  }

  async function startRecording() {
    if (!canRecordInBrowser || disabled || uploading) {
      startTransition(() => {
        setError(
          "Seu navegador não suporta gravação direta. Envie um arquivo de áudio abaixo."
        );
      });
      return;
    }

    startTransition(() => {
      setError(null);
      setSuccessMessage(null);
      setRecordingSeconds(0);
    });
    elapsedRef.current = 0;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickSupportedAudioMime();
      const recorder = new MediaRecorder(stream, { mimeType });
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const recordedDuration = Math.max(
          1,
          Math.min(MAX_AUDIO_DURATION_SEC, elapsedRef.current || 1)
        );
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || mimeType,
        });
        chunksRef.current = [];
        if (blob.size > 0) {
          void validateAndUpload(blob, recordedDuration);
        }
      };

      recorder.start();
      startTransition(() => {
        setIsRecording(true);
      });

      timerRef.current = setInterval(() => {
        elapsedRef.current += 1;
        const current = elapsedRef.current;
        startTransition(() => {
          setRecordingSeconds(current);
        });
        if (current >= MAX_AUDIO_DURATION_SEC) {
          stopRecording();
        }
      }, 1000);
    } catch {
      startTransition(() => {
        setError(
          "Permissão de microfone negada. Você pode enviar um arquivo de áudio."
        );
        setIsRecording(false);
      });
    }
  }

  const defaultLabel =
    kind === "AUDIO"
      ? "Enviar arquivo de áudio (até 2 min)"
      : "Enviar vídeo curto (até 30 s / 50 MB)";

  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-neutral-200 bg-neutral-50/70 p-3">
      <div className="flex flex-wrap items-center gap-2">
        {kind === "AUDIO" ? (
          isRecording ? (
            <button
              type="button"
              onClick={stopRecording}
              disabled={disabled || uploading}
              className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              Parar gravação ({formatSeconds(recordingSeconds)} / 02:00)
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startRecording()}
              disabled={disabled || uploading}
              className="inline-flex items-center gap-1.5 rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-100 disabled:opacity-50"
            >
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              Gravar áudio (até 2 min)
            </button>
          )
        ) : null}

        <label
          htmlFor={inputId}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 shadow-xs transition hover:bg-neutral-100"
        >
          {kind === "VIDEO" ? (
            <Video className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{uploading ? "Enviando..." : (label ?? defaultLabel)}</span>
        </label>
        <input
          ref={fileInputRef}
          id={inputId}
          type="file"
          accept={
            kind === "AUDIO"
              ? "audio/mpeg,audio/mp4,audio/webm,audio/ogg,audio/wav"
              : "video/mp4,video/webm,video/quicktime"
          }
          disabled={disabled || uploading || isRecording}
          onChange={handleFileChange}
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
      </div>

      {error ? (
        <p role="alert" className="text-xs font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
