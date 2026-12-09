"use client";

import {
  CheckCircle2,
  Lock,
  MessageSquareHeart,
  Mic,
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
  requestReactionAudioUploadUrlAction,
  submitReactionAction,
  type ReactionFormState,
} from "@/actions/reaction";

export interface ReactionFormProps {
  shortCode: string;
  creatorName?: string | null;
}

interface UploadedReactionAudio {
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number | null;
  previewUrl: string;
}

const INITIAL_STATE: ReactionFormState = { status: "idle", message: "" };
const MAX_TEXT_LENGTH = 2000;
const MAX_RECORDING_SECONDS = 120;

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

export function ReactionForm({ shortCode, creatorName }: ReactionFormProps) {
  const textId = useId();
  const consentId = useId();
  const fileInputId = useId();

  const [state, dispatch, isPending] = useActionState<
    ReactionFormState,
    FormData
  >(submitReactionAction, INITIAL_STATE);

  const [kind, setKind] = useState<"TEXT" | "AUDIO">("TEXT");
  const [textValue, setTextValue] = useState("");
  const [lgpdConsent, setLgpdConsent] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [uploadedAudio, setUploadedAudio] =
    useState<UploadedReactionAudio | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef<number>(0);

  const canRecordInBrowser =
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

  useEffect(() => {
    const url = uploadedAudio?.previewUrl;
    return () => {
      if (url && url.startsWith("blob:")) {
        URL.revokeObjectURL(url);
      }
    };
  }, [uploadedAudio?.previewUrl]);

  async function uploadAudioBlob(blob: Blob, durationSec: number | null) {
    startTransition(() => {
      setIsUploadingAudio(true);
      setAudioError(null);
    });

    try {
      const mimeType = blob.type || "audio/webm";
      const presigned = await requestReactionAudioUploadUrlAction(shortCode, {
        mimeType,
        sizeBytes: blob.size,
      });

      if (!presigned.ok) {
        startTransition(() => {
          setAudioError(presigned.error);
          setIsUploadingAudio(false);
        });
        return;
      }

      const uploadResponse = await fetch(presigned.data.uploadUrl, {
        method: "PUT",
        headers: presigned.data.requiredHeaders,
        body: blob,
      });

      if (!uploadResponse.ok) {
        startTransition(() => {
          setAudioError(
            "Não foi possível enviar o áudio agora. Tente novamente."
          );
          setIsUploadingAudio(false);
        });
        return;
      }

      const previewUrl = URL.createObjectURL(blob);
      startTransition(() => {
        setUploadedAudio({
          storageKey: presigned.data.storageKey,
          mimeType,
          sizeBytes: blob.size,
          durationSec,
          previewUrl,
        });
        setIsUploadingAudio(false);
      });
    } catch {
      startTransition(() => {
        setAudioError("Erro ao enviar o áudio. Verifique sua conexão.");
        setIsUploadingAudio(false);
      });
    }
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
    if (!canRecordInBrowser) {
      startTransition(() => {
        setAudioError(
          "Seu navegador não suporta gravação direta. Use o envio de arquivo de áudio abaixo."
        );
      });
      return;
    }

    startTransition(() => {
      setAudioError(null);
      setUploadedAudio(null);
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
          Math.min(MAX_RECORDING_SECONDS, elapsedRef.current || 1)
        );
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || mimeType,
        });
        chunksRef.current = [];
        if (blob.size > 0) {
          void uploadAudioBlob(blob, recordedDuration);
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
        if (current >= MAX_RECORDING_SECONDS) {
          stopRecording();
        }
      }, 1000);
    } catch {
      startTransition(() => {
        setAudioError(
          "Permissão de microfone negada. Você também pode enviar um arquivo de áudio."
        );
        setIsRecording(false);
      });
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    void uploadAudioBlob(file, null);
  }

  function handleDiscardAudio() {
    startTransition(() => {
      setUploadedAudio(null);
      setAudioError(null);
      setRecordingSeconds(0);
    });
  }

  if (state.status === "success") {
    return (
      <section
        aria-label="Reação enviada"
        className="w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] p-6 text-center shadow-sm"
      >
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--accent)]">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 className="mt-3 font-[family-name:var(--font-display)] text-xl font-semibold">
          Reação enviada com carinho
        </h3>
        <p role="status" className="mt-2 text-sm text-[var(--fg-muted)]">
          {state.message}
        </p>
      </section>
    );
  }

  const recipientTarget = creatorName?.trim()
    ? `para ${creatorName.trim()}`
    : "para quem criou esta história";

  const isSubmitDisabled =
    isPending ||
    isRecording ||
    isUploadingAudio ||
    (kind === "AUDIO" && !uploadedAudio);

  return (
    <section
      aria-label="Enviar reação privada"
      className="w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] p-6 text-left shadow-sm sm:p-8"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--accent)]">
          <MessageSquareHeart className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h3 className="font-[family-name:var(--font-display)] text-xl font-semibold">
            Deixe uma reação privada
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[var(--fg-muted)]">
            Envie uma mensagem ou áudio de volta {recipientTarget}. Sua reação é
            totalmente privada e nunca aparecerá publicamente nesta página.
          </p>
        </div>
      </div>

      <div
        role="group"
        aria-label="Formato da reação"
        className="mt-5 grid grid-cols-2 gap-2"
      >
        <button
          type="button"
          aria-pressed={kind === "TEXT"}
          onClick={() => {
            if (isRecording) {
              stopRecording();
            }
            startTransition(() => setKind("TEXT"));
          }}
          className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
            kind === "TEXT"
              ? "border-[var(--accent)] bg-[var(--accent)] text-white"
              : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:opacity-85"
          }`}
        >
          Mensagem de texto
        </button>
        <button
          type="button"
          aria-pressed={kind === "AUDIO"}
          onClick={() => startTransition(() => setKind("AUDIO"))}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
            kind === "AUDIO"
              ? "border-[var(--accent)] bg-[var(--accent)] text-white"
              : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:opacity-85"
          }`}
        >
          <Mic className="h-3.5 w-3.5" aria-hidden="true" />
          Áudio (até 2 min)
        </button>
      </div>

      <form action={dispatch} className="mt-5 flex flex-col gap-4">
        <input type="hidden" name="shortCode" value={shortCode} />
        <input type="hidden" name="kind" value={kind} />

        {kind === "TEXT" ? (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={textId}
              className="text-xs font-semibold text-[var(--fg-muted)]"
            >
              Sua mensagem
            </label>
            <textarea
              id={textId}
              name="text"
              rows={4}
              maxLength={MAX_TEXT_LENGTH}
              required
              disabled={isPending}
              value={textValue}
              onChange={(e) => setTextValue(e.target.value)}
              placeholder="Escreva o que você sentiu ao abrir este presente..."
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm leading-relaxed focus:border-[var(--accent)] focus:outline-none disabled:opacity-60"
            />
            <p className="text-right text-[11px] text-[var(--fg-muted)]">
              {textValue.length}/{MAX_TEXT_LENGTH}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4">
            {uploadedAudio ? (
              <div className="flex flex-col gap-3">
                <input
                  type="hidden"
                  name="storageKey"
                  value={uploadedAudio.storageKey}
                />
                <input
                  type="hidden"
                  name="mimeType"
                  value={uploadedAudio.mimeType}
                />
                <input
                  type="hidden"
                  name="sizeBytes"
                  value={String(uploadedAudio.sizeBytes)}
                />
                {uploadedAudio.durationSec !== null ? (
                  <input
                    type="hidden"
                    name="durationSec"
                    value={String(uploadedAudio.durationSec)}
                  />
                ) : null}

                <audio
                  controls
                  preload="metadata"
                  src={uploadedAudio.previewUrl}
                  className="w-full"
                />
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
                  <span>Áudio pronto para envio</span>
                  <button
                    type="button"
                    onClick={handleDiscardAudio}
                    disabled={isPending}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] px-2.5 py-1 text-xs font-medium hover:opacity-80"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Descartar áudio
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {!isRecording ? (
                    <button
                      type="button"
                      onClick={() => void startRecording()}
                      disabled={isUploadingAudio || isPending}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                    >
                      <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                      Gravar áudio (máx. 2 min)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-700"
                    >
                      <Square className="h-3.5 w-3.5" aria-hidden="true" />
                      Parar gravação ({formatSeconds(recordingSeconds)} / 02:00)
                    </button>
                  )}

                  {isUploadingAudio ? (
                    <span role="status" className="text-xs text-[var(--fg-muted)]">
                      Enviando áudio...
                    </span>
                  ) : null}
                </div>

                <div className="border-t border-[var(--border)] pt-3">
                  <label
                    htmlFor={fileInputId}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[var(--fg-muted)] underline hover:opacity-80"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    Ou enviar arquivo de áudio (MP3, M4A, WebM, OGG, WAV)
                  </label>
                  <input
                    id={fileInputId}
                    type="file"
                    accept="audio/mpeg,audio/mp4,audio/webm,audio/ogg,audio/wav"
                    disabled={isRecording || isUploadingAudio || isPending}
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </div>
              </div>
            )}

            {audioError ? (
              <p role="alert" className="text-xs font-medium text-red-600">
                {audioError}
              </p>
            ) : null}
          </div>
        )}

        <div className="flex items-start gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
          <input
            id={consentId}
            type="checkbox"
            name="lgpdConsent"
            value="true"
            required
            aria-required="true"
            disabled={isPending}
            checked={lgpdConsent}
            onChange={(e) => setLgpdConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--border)] accent-[var(--accent)]"
          />
          <label
            htmlFor={consentId}
            className="text-xs leading-relaxed text-[var(--fg-muted)]"
          >
            Autorizo o envio desta reação privada para o criador da história, em
            conformidade com a LGPD. Apenas o criador poderá vê-la ou ouvi-la, e
            ela pode ser apagada a qualquer momento.
          </label>
        </div>

        {state.status === "error" ? (
          <p role="alert" className="text-xs font-medium text-red-600">
            {state.message}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--fg-muted)]">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Visível apenas para o criador
          </span>
          <button
            type="submit"
            disabled={isSubmitDisabled}
            className="inline-flex items-center justify-center rounded-full bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending ? "Enviando reação..." : "Enviar reação privada"}
          </button>
        </div>
      </form>
    </section>
  );
}
