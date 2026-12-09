import { afterEach, describe, expect, it, vi } from "vitest";
import {
  encodeMonoWav,
  encodeMonoWavBuffer,
  ensureIosCompatibleAudio,
  pickSupportedAudioMime,
} from "./ios-compatible-audio";

describe("ios-compatible-audio", () => {
  const originalMediaRecorder = globalThis.MediaRecorder;
  const originalAudioContext = globalThis.window?.AudioContext;

  afterEach(() => {
    Object.defineProperty(globalThis, "MediaRecorder", {
      configurable: true,
      writable: true,
      value: originalMediaRecorder,
    });
    if (globalThis.window) {
      Object.defineProperty(globalThis.window, "AudioContext", {
        configurable: true,
        writable: true,
        value: originalAudioContext,
      });
    }
  });

  it("prefers audio/mp4 over audio/webm when both are supported", () => {
    Object.defineProperty(globalThis, "MediaRecorder", {
      configurable: true,
      writable: true,
      value: {
        isTypeSupported: (mime: string) =>
          mime === "audio/mp4" || mime === "audio/webm;codecs=opus",
      },
    });

    expect(pickSupportedAudioMime()).toBe("audio/mp4");
  });

  it("encodes a valid RIFF/WAVE 16-bit PCM header", () => {
    const samples = new Float32Array([0, 0.5, -0.5, 1]);
    const wavBuffer = encodeMonoWavBuffer(samples, 16000);
    const wavBlob = encodeMonoWav(samples, 16000);

    expect(wavBlob.type).toBe("audio/wav");
    expect(wavBlob.size).toBe(44 + samples.length * 2);

    const bytes = new Uint8Array(wavBuffer);
    const riff = String.fromCharCode(...bytes.slice(0, 4));
    const wave = String.fromCharCode(...bytes.slice(8, 12));
    expect(riff).toBe("RIFF");
    expect(wave).toBe("WAVE");
  });

  it("returns audio/mp4 blobs untouched without transcoding", async () => {
    const mp4 = new Blob(["fake-mp4"], { type: "audio/mp4" });
    const result = await ensureIosCompatibleAudio(mp4);
    expect(result).toBe(mp4);
  });

  it("transcodes audio/webm blobs into audio/wav when AudioContext is available", async () => {
    const closeMock = vi.fn().mockResolvedValue(undefined);
    const decodeMock = vi.fn().mockResolvedValue({
      numberOfChannels: 1,
      length: 4,
      sampleRate: 16000,
      getChannelData: () => new Float32Array([0.1, -0.1, 0.2, -0.2]),
    });

    Object.defineProperty(globalThis.window, "AudioContext", {
      configurable: true,
      writable: true,
      value: class MockAudioContext {
        decodeAudioData = decodeMock;
        close = closeMock;
      },
    });

    const webm = new Blob(["fake-webm"], { type: "audio/webm;codecs=opus" });
    // Polyfill Blob.prototype.arrayBuffer if missing in jsdom
    if (typeof webm.arrayBuffer !== "function") {
      webm.arrayBuffer = async () => new Uint8Array([1, 2, 3, 4]).buffer;
    }

    const result = await ensureIosCompatibleAudio(webm);
    expect(result.type).toBe("audio/wav");
    expect(decodeMock).toHaveBeenCalledTimes(1);
    expect(closeMock).toHaveBeenCalledTimes(1);
  });
});
