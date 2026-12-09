import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StoryView } from "@/components/story/story-view";
import { mswServer } from "@/test/msw/server";
import {
  MAX_VIDEO_UPLOAD_BYTES,
  MediaMomentUploader,
  type UploadedMomentMedia,
} from "./media-moment-uploader";

const mockRequestUploadUrlAction = vi.fn();
const mockRegisterMediaAction = vi.fn();

vi.mock("@/actions/story", () => ({
  requestUploadUrlAction: (...args: unknown[]) =>
    mockRequestUploadUrlAction(...args),
  registerMediaAction: (...args: unknown[]) => mockRegisterMediaAction(...args),
  deleteMediaAction: vi.fn(),
}));

function makeFileWithSize(name: string, type: string, sizeBytes: number): File {
  const file = new File(["dummy-media-content"], name, { type });
  Object.defineProperty(file, "size", { value: sizeBytes });
  return file;
}

describe("Momentos com Áudio e Vídeo Curto", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("MediaMomentUploader — client-side pre-checks", () => {
    it("rejects video larger than 50 MB before calling requestUploadUrlAction", async () => {
      render(
        <MediaMomentUploader
          storyId="story-1"
          momentId="m-1"
          kind="VIDEO"
          getMediaDurationSec={async () => 15}
        />
      );

      const input = document.querySelector(
        'input[type="file"]'
      ) as HTMLInputElement;
      const oversizedVideo = makeFileWithSize(
        "festa.mp4",
        "video/mp4",
        MAX_VIDEO_UPLOAD_BYTES + 1
      );

      fireEvent.change(input, { target: { files: [oversizedVideo] } });

      expect(await screen.findByRole("alert")).toHaveTextContent(/50\s*mb/i);
      expect(mockRequestUploadUrlAction).not.toHaveBeenCalled();
      expect(mockRegisterMediaAction).not.toHaveBeenCalled();
    });

    it("rejects video longer than 30 seconds before calling requestUploadUrlAction", async () => {
      render(
        <MediaMomentUploader
          storyId="story-1"
          momentId="m-1"
          kind="VIDEO"
          getMediaDurationSec={async () => 31.4}
        />
      );

      const input = document.querySelector(
        'input[type="file"]'
      ) as HTMLInputElement;
      const longVideo = makeFileWithSize("viagem.mp4", "video/mp4", 2_000_000);

      fireEvent.change(input, { target: { files: [longVideo] } });

      expect(await screen.findByRole("alert")).toHaveTextContent(/30\s*s/i);
      expect(mockRequestUploadUrlAction).not.toHaveBeenCalled();
      expect(mockRegisterMediaAction).not.toHaveBeenCalled();
    });

    it("rejects audio longer than 120 seconds before calling requestUploadUrlAction", async () => {
      render(
        <MediaMomentUploader
          storyId="story-1"
          momentId="m-1"
          kind="AUDIO"
          getMediaDurationSec={async () => 125}
        />
      );

      const input = document.querySelector(
        'input[type="file"]'
      ) as HTMLInputElement;
      const longAudio = makeFileWithSize(
        "declaracao.mp3",
        "audio/mpeg",
        1_500_000
      );

      fireEvent.change(input, { target: { files: [longAudio] } });

      expect(await screen.findByRole("alert")).toHaveTextContent(/2\s*min|120/i);
      expect(mockRequestUploadUrlAction).not.toHaveBeenCalled();
      expect(mockRegisterMediaAction).not.toHaveBeenCalled();
    });

    it("rejects file when duration metadata cannot be read before calling requestUploadUrlAction", async () => {
      render(
        <MediaMomentUploader
          storyId="story-1"
          momentId="m-1"
          kind="VIDEO"
          getMediaDurationSec={async () => null}
        />
      );

      const input = document.querySelector(
        'input[type="file"]'
      ) as HTMLInputElement;
      const unreadableVideo = makeFileWithSize(
        "corrompido.mp4",
        "video/mp4",
        1_000_000
      );

      fireEvent.change(input, { target: { files: [unreadableVideo] } });

      expect(await screen.findByRole("alert")).toHaveTextContent(/duração/i);
      expect(mockRequestUploadUrlAction).not.toHaveBeenCalled();
      expect(mockRegisterMediaAction).not.toHaveBeenCalled();
    });
  });

  describe("MediaMomentUploader — direct signed PUT upload via MSW", () => {
    it("uploads valid audio directly via PUT with requiredHeaders and registers Media", async () => {
      const uploadUrl = "https://storage.googleapis.com/upload-moment-audio";
      const captured: { headers: Headers | null; size: number } = {
        headers: null,
        size: 0,
      };

      mswServer.use(
        http.put(uploadUrl, async ({ request }) => {
          captured.headers = request.headers;
          const buf = await request.arrayBuffer();
          captured.size = buf.byteLength;
          return new HttpResponse(null, { status: 200 });
        })
      );

      mockRequestUploadUrlAction.mockResolvedValue({
        ok: true,
        data: {
          uploadUrl,
          storageKey: "stories/story-1/audio/rec-1.mp3",
          requiredHeaders: {
            "Content-Type": "audio/mpeg",
            "x-goog-content-length-range": "1,20971520",
          },
        },
      });
      mockRegisterMediaAction.mockResolvedValue({
        ok: true,
        data: { mediaId: "med-audio-1" },
      });

      const onUploaded = vi.fn<(media: UploadedMomentMedia) => void>();

      render(
        <MediaMomentUploader
          storyId="story-1"
          momentId="m-1"
          kind="AUDIO"
          getMediaDurationSec={async () => 42.3}
          onUploaded={onUploaded}
        />
      );

      const input = document.querySelector(
        'input[type="file"]'
      ) as HTMLInputElement;
      const validAudio = new File(["fake-mp3-bytes"], "voz.mp3", {
        type: "audio/mpeg",
      });

      fireEvent.change(input, { target: { files: [validAudio] } });

      await waitFor(() => {
        expect(mockRegisterMediaAction).toHaveBeenCalledWith("story-1", {
          storageKey: "stories/story-1/audio/rec-1.mp3",
          kind: "AUDIO",
          mimeType: "audio/mpeg",
          sizeBytes: validAudio.size,
          role: "MOMENT",
          momentId: "m-1",
          durationSec: 42,
        });
      });

      expect(mockRequestUploadUrlAction).toHaveBeenCalledWith("story-1", {
        mimeType: "audio/mpeg",
        sizeBytes: validAudio.size,
        role: "MOMENT",
        momentId: "m-1",
      });
      expect(captured.size).toBe(validAudio.size);
      expect(captured.headers?.get("content-type")).toBe("audio/mpeg");
      expect(captured.headers?.get("x-goog-content-length-range")).toBe(
        "1,20971520"
      );
      expect(onUploaded).toHaveBeenCalledWith(
        expect.objectContaining({
          mediaId: "med-audio-1",
          kind: "AUDIO",
          storageKey: "stories/story-1/audio/rec-1.mp3",
          durationSec: 42,
        })
      );
    });

    it("uploads valid short video directly via PUT with requiredHeaders and registers Media", async () => {
      const uploadUrl = "https://storage.googleapis.com/upload-moment-video";
      const captured: { headers: Headers | null } = { headers: null };

      mswServer.use(
        http.put(uploadUrl, async ({ request }) => {
          captured.headers = request.headers;
          return new HttpResponse(null, { status: 200 });
        })
      );

      mockRequestUploadUrlAction.mockResolvedValue({
        ok: true,
        data: {
          uploadUrl,
          storageKey: "stories/story-1/video/clip-1.mp4",
          requiredHeaders: {
            "Content-Type": "video/mp4",
            "x-goog-content-length-range": "1,52428800",
          },
        },
      });
      mockRegisterMediaAction.mockResolvedValue({
        ok: true,
        data: { mediaId: "med-video-1" },
      });

      const onUploaded = vi.fn<(media: UploadedMomentMedia) => void>();

      render(
        <MediaMomentUploader
          storyId="story-1"
          momentId="m-2"
          kind="VIDEO"
          getMediaDurationSec={async () => 18.7}
          onUploaded={onUploaded}
        />
      );

      const input = document.querySelector(
        'input[type="file"]'
      ) as HTMLInputElement;
      const validVideo = new File(["fake-mp4-bytes"], "brinde.mp4", {
        type: "video/mp4",
      });

      fireEvent.change(input, { target: { files: [validVideo] } });

      await waitFor(() => {
        expect(mockRegisterMediaAction).toHaveBeenCalledWith("story-1", {
          storageKey: "stories/story-1/video/clip-1.mp4",
          kind: "VIDEO",
          mimeType: "video/mp4",
          sizeBytes: validVideo.size,
          role: "MOMENT",
          momentId: "m-2",
          durationSec: 19,
        });
      });

      expect(captured.headers?.get("content-type")).toBe("video/mp4");
      expect(captured.headers?.get("x-goog-content-length-range")).toBe(
        "1,52428800"
      );
      expect(onUploaded).toHaveBeenCalledWith(
        expect.objectContaining({
          mediaId: "med-video-1",
          kind: "VIDEO",
          storageKey: "stories/story-1/video/clip-1.mp4",
          durationSec: 19,
        })
      );
    });
  });

  describe("StoryView — accessible HTML5 audio & video players without autoplay", () => {
    it("renders <audio controls preload='metadata'> and <video controls playsInline preload='metadata'> without autoplay and hides media on locked sealed moments", () => {
      const { container } = render(
        <StoryView
          occasion={{
            id: "casal",
            label: "Casal",
            counter: { kind: "time-together", label: "Juntos há" },
          }}
          themeId="classico"
          recipientNames={["Ana", "Lucas"]}
          dedication="Para sempre."
          moments={[
            {
              id: "m-audio",
              position: 0,
              kind: "AUDIO",
              title: "Recado de voz",
              text: "Ouça quando sentir saudade.",
              mediaKind: "AUDIO",
              mediaUrl: "https://storage.googleapis.com/bucket/audio-1.mp3",
            },
            {
              id: "m-video",
              position: 1,
              kind: "VIDEO",
              title: "Nosso brinde",
              text: "O instante exato da virada.",
              mediaKind: "VIDEO",
              mediaUrl: "https://storage.googleapis.com/bucket/video-1.mp4",
            },
            {
              id: "m-sealed-locked",
              position: 2,
              kind: "SEALED",
              isSealedLocked: true,
              unlockAtIso: "2030-06-12T12:00:00.000Z",
              title: "Carta futura",
              text: "",
              mediaKind: "AUDIO",
              mediaUrl: "https://storage.googleapis.com/bucket/secret.mp3",
            },
          ]}
        />
      );

      const audioEls = container.querySelectorAll("audio");
      expect(audioEls).toHaveLength(1);
      const audioEl = audioEls[0]!;
      expect(audioEl).toHaveAttribute("controls");
      expect(audioEl).toHaveAttribute("preload", "auto");
      expect(audioEl).toHaveAttribute(
        "src",
        "https://storage.googleapis.com/bucket/audio-1.mp3"
      );
      expect(audioEl).not.toHaveAttribute("autoplay");
      expect(audioEl.getAttribute("aria-label")).toMatch(/recado de voz/i);

      const videoEls = container.querySelectorAll("video");
      expect(videoEls).toHaveLength(1);
      const videoEl = videoEls[0]!;
      expect(videoEl).toHaveAttribute("controls");
      expect(videoEl).toHaveAttribute("playsinline");
      expect(videoEl).toHaveAttribute("preload", "metadata");
      expect(videoEl).toHaveAttribute(
        "src",
        "https://storage.googleapis.com/bucket/video-1.mp4"
      );
      expect(videoEl).not.toHaveAttribute("autoplay");
      expect(videoEl.getAttribute("aria-label")).toMatch(/nosso brinde/i);
    });
  });

});
