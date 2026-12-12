"use client";

import {
  Check,
  Lock,
  Mic,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  deleteMediaAction,
  registerMediaAction,
  requestUploadUrlAction,
} from "@/actions/story";
import {
  tellByAudioAction,
  type TellByAudioActionState,
} from "@/actions/tell-by-audio";
import {
  ensureIosCompatibleAudio,
  pickSupportedAudioMime,
} from "@/lib/audio/ios-compatible-audio";
import { getUpgradePriceCents, PLANS, type PlanId } from "@/lib/plans";
import type { Tone } from "@/occasions";
import { formatReaisCompact } from "./theme-picker";

export interface NarrationAudioInfo {
  mediaId: string;
  url: string;
  durationSec?: number | null;
  transcript?: string | null;
}

export interface TellByAudioPanelProps {
  storyId: string;
  tones: Tone[];
  mode: "create" | "edit";
  paidPlanId: PlanId | null;
  initialAudio?: NarrationAudioInfo | null;
  disabled?: boolean;
  onAudioChange?: (audio: NarrationAudioInfo | null) => void;
  onAddMomentFromText?: (text: string) => void | Promise<void>;
  onRequestUpgrade?: (targetPlan: PlanId) => void;
  /** Avisado quando começa/termina uma gravação ou envio de áudio. */
  onBusyChange?: (busy: boolean) => void;
}

const INITIAL_STATE: TellByAudioActionState = { status: "idle" };
const MAX_RECORDING_SECONDS = 120;

function formatSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function TellByAudioPanel({
  storyId,
  tones,
  mode,
  paidPlanId,
  initialAudio = null,
  disabled = false,
  onAudioChange,
  onAddMomentFromText,
  onRequestUpgrade,
  onBusyChange,
}: TellByAudioPanelProps) {
  const fileInputId = useId();
  const toneSelectId = useId();
  const consentId = useId();

  const [savedAudio, setSavedAudio] = useState<NarrationAudioInfo | null>(
    initialAudio
  );
  const [selectedToneId, setSelectedToneId] = useState<string>(
    tones[0]?.id ?? ""
  );
  const [lgpdConsent, setLgpdConsent] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [editableVersions, setEditableVersions] = useState<string[]>([]);
  const [addedIndex, setAddedIndex] = useState<number | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef<number>(0);

  const [state, dispatch, isPending] = useActionState<
    TellByAudioActionState,
    FormData
  >(async (prevState, formData) => {
    const result = await tellByAudioAction(prevState, formData);
    startTransition(() => {
      setAddedIndex(null);
      if (result.status === "success") {
        setEditableVersions([...result.versions]);
      }
    });
    return result;
  }, INITIAL_STATE);

  const canRecordInBrowser =
    typeof window !== "undefined" &&
    typeof MediaRecorder !== "undefined" &&
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  const busy = isRecording || isUploading;
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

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

  useEffect(() => {
    const url = savedAudio?.url;
    return () => {
      if (url && url.startsWith("blob:")) {
        URL.revokeObjectURL(url);
      }
    };
  }, [savedAudio?.url]);

  const isLockedInEdit =
    mode === "edit" &&
    paidPlanId !== null &&
    !PLANS[paidPlanId].allowTellByAudio;

  if (isLockedInEdit && paidPlanId) {
    const upgradeDiffCents = getUpgradePriceCents(paidPlanId, "inesquecivel");
    return (
      <section
        aria-label="Conte por áudio"
        className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2">
            <Lock
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div>
              <h3 className="text-sm font-semibold text-amber-950">
                Conte por Áudio (Inesquecível)
              </h3>
              <p className="mt-0.5 text-xs text-amber-900">
                Grave 1 a 2 minutos contando sua história, transcreva e lapide
                com IA mantendo sua voz original tocável. Disponível no plano
                Inesquecível (+{formatReaisCompact(upgradeDiffCents)}).
              </p>
            </div>
          </div>
          {onRequestUpgrade ? (
            <button
              type="button"
              onClick={() => onRequestUpgrade("inesquecivel")}
              className="shrink-0 rounded-lg bg-amber-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-800"
            >
              Fazer upgrade
            </button>
          ) : null}
        </div>

        {savedAudio ? (
          <audio
            controls
            preload="metadata"
            src={savedAudio.url}
            aria-label="Áudio original da sua história"
            className="w-full"
          />
        ) : null}
      </section>
    );
  }

  async function uploadAudioBlob(blob: Blob, durationSec: number | null) {
    startTransition(() => {
      setIsUploading(true);
      setUploadError(null);
    });

    try {
      const compatibleBlob = await ensureIosCompatibleAudio(blob);
      const mimeType = compatibleBlob.type || "audio/mp4";
      const presigned = await requestUploadUrlAction(storyId, {
        mimeType,
        sizeBytes: compatibleBlob.size,
        role: "NARRATION",
      });

      if (!presigned.ok) {
        startTransition(() => {
          setUploadError(presigned.error);
          setIsUploading(false);
        });
        return;
      }

      const uploadRes = await fetch(presigned.data.uploadUrl, {
        method: "PUT",
        headers: presigned.data.requiredHeaders,
        body: compatibleBlob,
      });

      if (!uploadRes.ok) {
        startTransition(() => {
          setUploadError("Falha ao enviar o áudio. Tente novamente.");
          setIsUploading(false);
        });
        return;
      }

      const registered = await registerMediaAction(storyId, {
        storageKey: presigned.data.storageKey,
        kind: "AUDIO",
        mimeType,
        sizeBytes: compatibleBlob.size,
        role: "NARRATION",
        durationSec,
      });

      if (!registered.ok) {
        startTransition(() => {
          setUploadError(registered.error);
          setIsUploading(false);
        });
        return;
      }

      const previewUrl =
        typeof URL.createObjectURL === "function"
          ? URL.createObjectURL(compatibleBlob)
          : presigned.data.uploadUrl;

      const nextAudio: NarrationAudioInfo = {
        mediaId: registered.data.mediaId,
        url: previewUrl,
        durationSec,
      };

      startTransition(() => {
        setSavedAudio(nextAudio);
        setIsUploading(false);
      });
      onAudioChange?.(nextAudio);
    } catch {
      startTransition(() => {
        setUploadError("Não foi possível enviar o áudio agora.");
        setIsUploading(false);
      });
    }
  }

  async function handleStartRecording() {
    if (!canRecordInBrowser || disabled || isUploading) return;
    startTransition(() => {
      setUploadError(null);
      setRecordingSeconds(0);
    });
    elapsedRef.current = 0;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = pickSupportedAudioMime();
      const recorder =
        typeof MediaRecorder.isTypeSupported === "function" &&
        MediaRecorder.isTypeSupported(mimeType)
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        if (streamRef.current) {
          for (const track of streamRef.current.getTracks()) {
            track.stop();
          }
          streamRef.current = null;
        }
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || mimeType,
        });
        const duration = Math.max(1, elapsedRef.current);
        startTransition(() => {
          setIsRecording(false);
        });
        if (blob.size > 0) {
          void uploadAudioBlob(blob, Math.min(duration, MAX_RECORDING_SECONDS));
        }
      };

      recorder.start();
      startTransition(() => {
        setIsRecording(true);
      });

      timerRef.current = setInterval(() => {
        elapsedRef.current += 1;
        const nextSec = elapsedRef.current;
        startTransition(() => {
          setRecordingSeconds(nextSec);
        });
        if (nextSec >= MAX_RECORDING_SECONDS) {
          recorderRef.current?.stop();
        }
      }, 1000);
    } catch {
      startTransition(() => {
        setUploadError(
          "Não foi possível acessar o microfone. Você pode enviar um arquivo de áudio abaixo."
        );
      });
    }
  }

  function handleStopRecording() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    void uploadAudioBlob(file, null);
  }

  function handleRemoveAudio() {
    if (!savedAudio || disabled || isPending) return;
    const toDelete = savedAudio.mediaId;
    startTransition(() => {
      setSavedAudio(null);
      setUploadError(null);
    });
    onAudioChange?.(null);

    void deleteMediaAction(storyId, toDelete).then((res) => {
      if (!res.ok) {
        startTransition(() => {
          setUploadError(res.error);
        });
      }
    });
  }

  function handleAddVersionAsMoment(idx: number) {
    const versionText = editableVersions[idx]?.trim();
    if (!versionText || !onAddMomentFromText) return;
    startTransition(() => {
      setAddedIndex(idx);
    });
    void onAddMomentFromText(versionText);
  }

  const canSubmit =
    !disabled &&
    !isPending &&
    !isUploading &&
    Boolean(savedAudio) &&
    lgpdConsent;

  return (
    <section
      aria-label="Conte por áudio"
      className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-neutral-50/90 p-4"
    >
      <div>
        <h3 className="text-sm font-semibold text-neutral-900">
          Conte por áudio (1–2 min)
        </h3>
        <p className="mt-0.5 text-xs text-neutral-600">
          Fale com suas próprias palavras, transcreva e lapide com IA. Sua voz
          original fica salva e tocável na história.
        </p>
      </div>

      {/* Record / Upload controls */}
      <div className="flex flex-wrap items-center gap-3">
        {canRecordInBrowser ? (
          isRecording ? (
            <button
              type="button"
              onClick={handleStopRecording}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-red-700"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              Parar gravação ({formatSeconds(recordingSeconds)} / 02:00)
            </button>
          ) : (
            <button
              type="button"
              disabled={disabled || isUploading || isPending}
              onClick={handleStartRecording}
              className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              Gravar áudio (até 2 min)
            </button>
          )
        ) : null}

        <div className="flex items-center gap-2">
          <label
            htmlFor={fileInputId}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-medium text-neutral-800 transition hover:bg-neutral-100"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {isUploading ? "Enviando áudio..." : "Enviar arquivo de áudio"}
          </label>
          <input
            id={fileInputId}
            type="file"
            accept="audio/*"
            disabled={disabled || isUploading || isPending || isRecording}
            onChange={handleFileChange}
            className="sr-only"
          />
        </div>
      </div>

      {uploadError ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
        >
          {uploadError}
        </p>
      ) : null}

      {/* Playable saved narration audio (zero autoplay) */}
      {savedAudio ? (
        <div className="flex flex-col gap-2 rounded-lg border border-neutral-200 bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-neutral-700">
              Áudio original salvo na história
            </span>
            <button
              type="button"
              disabled={disabled || isPending}
              onClick={handleRemoveAudio}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Remover áudio
            </button>
          </div>
          <audio
            controls
            preload="metadata"
            src={savedAudio.url}
            aria-label="Áudio original da sua história"
            className="w-full"
          />
        </div>
      ) : null}

      {/* React 19 useActionState form (zero onSubmit) */}
      <form action={dispatch} className="flex flex-col gap-3">
        <input type="hidden" name="storyId" value={storyId} />
        <input
          type="hidden"
          name="audioMediaId"
          value={savedAudio?.mediaId ?? ""}
        />
        <input
          type="hidden"
          name="lgpdConsent"
          value={lgpdConsent ? "true" : "false"}
        />

        <div className="flex flex-wrap items-end justify-between gap-3">
          {tones.length > 0 ? (
            <div className="flex flex-col gap-1">
              <label
                htmlFor={toneSelectId}
                className="text-xs font-medium text-neutral-700"
              >
                Tom da narrativa
              </label>
              <select
                id={toneSelectId}
                name="toneId"
                disabled={disabled || isPending}
                value={selectedToneId}
                onChange={(e) => setSelectedToneId(e.target.value)}
                className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
              >
                {tones.map((tone) => (
                  <option key={tone.id} value={tone.id}>
                    {tone.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            {isPending
              ? "Transcrevendo e lapidando..."
              : "Transcrever e lapidar com IA"}
          </button>
        </div>

        <div className="flex items-start gap-2">
          <input
            id={consentId}
            type="checkbox"
            required
            disabled={disabled || isPending}
            checked={lgpdConsent}
            onChange={(e) => setLgpdConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
          />
          <label
            htmlFor={consentId}
            className="text-xs leading-relaxed text-neutral-600"
          >
            Autorizo o processamento e a transcrição do meu áudio pela IA para
            gerar sugestões de texto nesta história (LGPD).
          </label>
        </div>
      </form>

      {/* Feedback & 3 editable narrative versions */}
      <div aria-live="polite" className="flex flex-col gap-3">
        {state.status === "unavailable" ? (
          <div
            role="status"
            className="flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
          >
            <p>{state.message}</p>
            {state.transcript ? (
              <p className="rounded-md bg-white/80 p-2 text-neutral-800">
                <strong>Transcrição:</strong> {state.transcript}
              </p>
            ) : null}
          </div>
        ) : null}

        {state.status === "quota_exceeded" || state.status === "error" ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
          >
            {state.message}
          </p>
        ) : null}

        {state.status === "success" ? (
          <div className="flex flex-col gap-3">
            <div className="rounded-lg border border-neutral-200 bg-white p-3 text-xs text-neutral-700">
              <p className="font-semibold text-neutral-900">
                Transcrição original
              </p>
              <p className="mt-1 whitespace-pre-line leading-relaxed">
                {state.transcript}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {editableVersions.map((version, idx) => {
                const isAdded = addedIndex === idx;
                return (
                  <div
                    key={`audio-version-${idx}`}
                    className={`flex flex-col justify-between gap-2 rounded-lg border p-3 text-xs ${
                      isAdded
                        ? "border-emerald-400 bg-emerald-50/70"
                        : "border-neutral-200 bg-white"
                    }`}
                  >
                    <label
                      htmlFor={`audio-version-text-${idx}`}
                      className="text-[11px] font-semibold text-neutral-600"
                    >
                      Versão {idx + 1}
                    </label>
                    <textarea
                      id={`audio-version-text-${idx}`}
                      rows={5}
                      value={version}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setEditableVersions((prev) =>
                          prev.map((item, i) => (i === idx ? nextVal : item))
                        );
                      }}
                      className="w-full rounded-md border border-neutral-200 bg-neutral-50/50 p-2 text-xs leading-relaxed text-neutral-800 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15"
                    />
                    {onAddMomentFromText ? (
                      <button
                        type="button"
                        disabled={disabled || !version.trim()}
                        onClick={() => handleAddVersionAsMoment(idx)}
                        className="inline-flex items-center justify-center gap-1 rounded-md bg-neutral-900 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50"
                      >
                        {isAdded ? (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Adicionado
                          </>
                        ) : (
                          "Adicionar como momento"
                        )}
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
