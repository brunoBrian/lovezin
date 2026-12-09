/**
 * Utilities to ensure browser-recorded audio plays reliably across iOS Safari,
 * Chrome iOS, Android, and Desktop browsers.
 *
 * iOS WebKit does not support `audio/webm` in `<audio>` elements. We therefore:
 * 1. Prefer `audio/mp4` (AAC) when `MediaRecorder` supports it.
 * 2. Fall back to client-side PCM WAV (`audio/wav`, 16kHz mono) whenever the
 *    browser can only record `audio/webm` or `audio/ogg`.
 */

const IOS_COMPATIBLE_AUDIO_MIMES = new Set([
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/x-m4a",
]);

const TARGET_WAV_SAMPLE_RATE = 16000;

export function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === "undefined") {
    return "audio/mp4";
  }
  const candidates = [
    "audio/mp4;codecs=mp4a.40.2",
    "audio/mp4",
    "audio/webm;codecs=opus",
    "audio/webm",
  ];
  for (const mime of candidates) {
    if (
      typeof MediaRecorder.isTypeSupported === "function" &&
      MediaRecorder.isTypeSupported(mime)
    ) {
      return mime;
    }
  }
  return "audio/mp4";
}

function normalizeBaseMime(mime: string): string {
  return (mime.split(";")[0] ?? "").trim().toLowerCase();
}

/**
 * Encodes mono 32-bit float PCM samples (-1..1) into a standard 16-bit PCM
 * RIFF/WAVE `ArrayBuffer` playable natively on all iOS/Android/Desktop
 * browsers.
 */
export function encodeMonoWavBuffer(
  samples: Float32Array,
  sampleRate: number
): ArrayBuffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(
      offset,
      clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff,
      true
    );
    offset += 2;
  }

  return buffer;
}

export function encodeMonoWav(
  samples: Float32Array,
  sampleRate: number
): Blob {
  return new Blob([encodeMonoWavBuffer(samples, sampleRate)], {
    type: "audio/wav",
  });
}

function mixDownAndResample(
  audioBuffer: AudioBuffer,
  targetRate: number
): { samples: Float32Array; sampleRate: number } {
  const numChannels = audioBuffer.numberOfChannels;
  const length = audioBuffer.length;
  const mono = new Float32Array(length);

  for (let ch = 0; ch < numChannels; ch += 1) {
    const channelData = audioBuffer.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      mono[i] = (mono[i] ?? 0) + (channelData[i] ?? 0) / numChannels;
    }
  }

  const sourceRate = audioBuffer.sampleRate;
  if (sourceRate <= targetRate) {
    return { samples: mono, sampleRate: sourceRate };
  }

  const ratio = sourceRate / targetRate;
  const outputLength = Math.max(1, Math.floor(length / ratio));
  const resampled = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i += 1) {
    const idx = Math.min(length - 1, Math.floor(i * ratio));
    resampled[i] = mono[idx] ?? 0;
  }

  return { samples: resampled, sampleRate: targetRate };
}

/**
 * Ensures a recorded audio `Blob` uses a container playable on iOS Safari.
 * - `audio/mp4`, `audio/mpeg`, and `audio/wav` are returned unchanged.
 * - `audio/webm` / `audio/ogg` are decoded via Web Audio API and re-encoded to
 *   16kHz mono `audio/wav` so iOS devices can play them natively.
 * - Falls back safely to the original `Blob` if Web Audio API is unavailable.
 */
export async function ensureIosCompatibleAudio(blob: Blob): Promise<Blob> {
  const baseMime = normalizeBaseMime(blob.type);
  if (IOS_COMPATIBLE_AUDIO_MIMES.has(baseMime)) {
    return blob;
  }

  const AudioCtx =
    typeof window !== "undefined"
      ? window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      : undefined;

  if (!AudioCtx) {
    return blob;
  }

  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioCtx();
    const arrayBuffer = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const { samples, sampleRate } = mixDownAndResample(
      decoded,
      TARGET_WAV_SAMPLE_RATE
    );
    return encodeMonoWav(samples, sampleRate);
  } catch {
    return blob;
  } finally {
    if (ctx && typeof ctx.close === "function") {
      await ctx.close().catch(() => undefined);
    }
  }
}
