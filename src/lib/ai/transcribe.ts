import "server-only";
import { AiUnavailableError } from "./provider";

export const WHISPER_ENDPOINT =
  "https://api.openai.com/v1/audio/transcriptions";
export const WHISPER_MODEL = "whisper-1";
// OpenAI Whisper pricing: $0.006/min = 6_000 micro-USD/min = 100 micro-USD/sec
const WHISPER_MICROS_PER_SECOND = 100;
const DEFAULT_FALLBACK_DURATION_SEC = 60;

export interface TranscribeAudioParams {
  audioBuffer: Buffer | Uint8Array | ArrayBuffer;
  mimeType: string;
  durationSec?: number | null;
  language?: string;
  env?: Record<string, string | undefined>;
}

export interface TranscribeAudioResult {
  transcript: string;
  model: string;
  costUsdMicros: number;
}

function getOpenAiApiKey(
  env: Record<string, string | undefined> = process.env
): string | null {
  const trimmed = env.OPENAI_API_KEY?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

export function isTranscriptionConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return getOpenAiApiKey(env) !== null;
}

export function estimateWhisperCostUsdMicros(
  durationSec?: number | null
): number {
  const effectiveSeconds =
    typeof durationSec === "number" &&
    Number.isFinite(durationSec) &&
    durationSec > 0
      ? durationSec
      : DEFAULT_FALLBACK_DURATION_SEC;

  return Math.ceil(effectiveSeconds * WHISPER_MICROS_PER_SECOND);
}

function extensionForAudioMime(mimeType: string): string {
  const normalized = mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  switch (normalized) {
    case "audio/mp4":
    case "audio/x-m4a":
    case "audio/m4a":
      return "m4a";
    case "audio/mpeg":
    case "audio/mp3":
      return "mp3";
    case "audio/ogg":
      return "ogg";
    case "audio/wav":
    case "audio/wave":
    case "audio/x-wav":
      return "wav";
    default:
      return "webm";
  }
}

function toBlobPart(data: Buffer | Uint8Array | ArrayBuffer): ArrayBuffer {
  if (data instanceof ArrayBuffer) {
    return data;
  }
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  return copy.buffer;
}

/**
 * Transcribes an audio recording using OpenAI Whisper (`whisper-1`).
 * Throws `AiUnavailableError` immediately without making any HTTP call when
 * `OPENAI_API_KEY` is not configured.
 */
export async function transcribeAudio(
  params: TranscribeAudioParams
): Promise<TranscribeAudioResult> {
  const apiKey = getOpenAiApiKey(params.env);
  if (!apiKey) {
    throw new AiUnavailableError(
      "Serviço de transcrição não configurado neste ambiente. Verifique OPENAI_API_KEY."
    );
  }

  const normalizedMime = params.mimeType.trim() || "audio/webm";
  const ext = extensionForAudioMime(normalizedMime);
  const blob = new Blob([toBlobPart(params.audioBuffer)], {
    type: normalizedMime,
  });

  const formData = new FormData();
  formData.append("file", blob, `narration.${ext}`);
  formData.append("model", WHISPER_MODEL);
  formData.append("language", params.language?.trim() || "pt");

  const response = await fetch(WHISPER_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error(
      `Whisper transcription failed with status ${response.status}`
    );
  }

  const payload = (await response.json()) as { text?: unknown };
  const transcript =
    typeof payload.text === "string" ? payload.text.trim() : "";

  if (!transcript) {
    throw new Error("A transcrição retornou vazia.");
  }

  return {
    transcript,
    model: WHISPER_MODEL,
    costUsdMicros: estimateWhisperCostUsdMicros(params.durationSec),
  };
}
