import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mswServer } from "@/test/msw/server";
import { AiUnavailableError } from "./provider";
import {
  isTranscriptionConfigured,
  transcribeAudio,
} from "./transcribe";

const WHISPER_ENDPOINT = "https://api.openai.com/v1/audio/transcriptions";

describe("AI audio transcription (Whisper)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.OPENAI_API_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("throws AiUnavailableError without making any HTTP call when OPENAI_API_KEY is missing", async () => {
    let httpCalls = 0;
    mswServer.use(
      http.post(WHISPER_ENDPOINT, () => {
        httpCalls += 1;
        return HttpResponse.json({ text: "should not be called" });
      })
    );

    expect(isTranscriptionConfigured()).toBe(false);

    await expect(
      transcribeAudio({
        audioBuffer: Buffer.from("fake-audio-bytes"),
        mimeType: "audio/webm",
        durationSec: 45,
      })
    ).rejects.toThrow(AiUnavailableError);

    expect(httpCalls).toBe(0);
  });

  it("transcribes audio via OpenAI Whisper (MSW) and estimates cost in micro-USD", async () => {
    process.env.OPENAI_API_KEY = "sk-test-whisper-key-not-real";
    expect(isTranscriptionConfigured()).toBe(true);

    let receivedAuthHeader: string | null = null;
    let receivedModel: string | null = null;
    let receivedLanguage: string | null = null;
    let receivedFilePresent = false;

    mswServer.use(
      http.post(WHISPER_ENDPOINT, async ({ request }) => {
        receivedAuthHeader = request.headers.get("authorization");
        const formData = await request.formData();
        receivedModel = String(formData.get("model") ?? "");
        receivedLanguage = String(formData.get("language") ?? "");
        const file = formData.get("file");
        receivedFilePresent = file !== null && typeof file === "object";

        return HttpResponse.json({
          text: "  Nos conhecemos na praia em Florianópolis num sábado de chuva.  ",
        });
      })
    );

    const result = await transcribeAudio({
      audioBuffer: Buffer.from("webm-audio-payload"),
      mimeType: "audio/webm",
      durationSec: 90,
      language: "pt",
    });

    expect(receivedAuthHeader).toBe("Bearer sk-test-whisper-key-not-real");
    expect(receivedModel).toBe("whisper-1");
    expect(receivedLanguage).toBe("pt");
    expect(receivedFilePresent).toBe(true);

    expect(result.transcript).toBe(
      "Nos conhecemos na praia em Florianópolis num sábado de chuva."
    );
    // Whisper pricing: $0.006/min = 100 micros/sec -> 90 * 100 = 9000 micros
    expect(result.costUsdMicros).toBe(9000);
    expect(result.model).toBe("whisper-1");
  });

  it("throws when Whisper returns a 500 error", async () => {
    process.env.OPENAI_API_KEY = "sk-test-whisper-key-not-real";

    mswServer.use(
      http.post(WHISPER_ENDPOINT, () =>
        HttpResponse.json({ error: { message: "server error" } }, { status: 500 })
      )
    );

    await expect(
      transcribeAudio({
        audioBuffer: Buffer.from("webm-audio-payload"),
        mimeType: "audio/webm",
        durationSec: 30,
      })
    ).rejects.toThrow();
  });
});
