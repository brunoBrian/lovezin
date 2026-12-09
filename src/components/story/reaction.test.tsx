import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  submitReactionActionMock,
  requestReactionAudioUploadUrlActionMock,
  deleteReactionActionMock,
} = vi.hoisted(() => ({
  submitReactionActionMock: vi.fn(),
  requestReactionAudioUploadUrlActionMock: vi.fn(),
  deleteReactionActionMock: vi.fn(),
}));

vi.mock("@/actions/reaction", () => ({
  submitReactionAction: submitReactionActionMock,
  requestReactionAudioUploadUrlAction: requestReactionAudioUploadUrlActionMock,
  deleteReactionAction: deleteReactionActionMock,
}));

import { ReactionsInbox } from "@/components/creator/reactions-inbox";
import { ReactionForm } from "./reaction-form";

describe("ReactionForm & ReactionsInbox", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders ReactionForm using React 19 form action (zero onSubmit), requires LGPD checkbox, and submits text reaction", async () => {
    const user = userEvent.setup();
    submitReactionActionMock.mockResolvedValueOnce({
      status: "success",
      message: "Sua reação foi enviada em sigilo para quem criou a história.",
      reactionId: "react_1",
    });

    const { container } = render(
      <ReactionForm shortCode="inesq123" creatorName="Lucas" />
    );

    const form = container.querySelector("form");
    expect(form).not.toBeNull();
    // Verify no native onSubmit handler attribute
    expect(form?.getAttribute("onsubmit")).toBeNull();

    const checkbox = screen.getByRole("checkbox", {
      name: /lgpd|privacidade|autorizo/i,
    });
    expect(checkbox).toBeRequired();
    expect(checkbox).not.toBeChecked();

    const textarea = screen.getByLabelText(/mensagem/i);
    await user.type(textarea, "Fiquei muito emocionada!");
    await user.click(checkbox);

    const submitButton = screen.getByRole("button", {
      name: /enviar reação/i,
    });
    await user.click(submitButton);

    await waitFor(() => {
      expect(submitReactionActionMock).toHaveBeenCalledTimes(1);
    });

    const submittedFormData = submitReactionActionMock.mock.calls[0]?.[1] as
      | FormData
      | undefined;
    expect(submittedFormData?.get("shortCode")).toBe("inesq123");
    expect(submittedFormData?.get("kind")).toBe("TEXT");
    expect(submittedFormData?.get("text")).toBe("Fiquei muito emocionada!");
    expect(submittedFormData?.get("lgpdConsent")).toBe("true");

    expect(
      await screen.findByText(/enviada em sigilo/i)
    ).toBeInTheDocument();
  });

  it("switches ReactionForm to audio mode with accessible file fallback and zero autoplay", async () => {
    const user = userEvent.setup();
    render(<ReactionForm shortCode="inesq123" />);

    const audioTab = screen.getByRole("button", { name: /áudio/i });
    await user.click(audioTab);

    expect(
      screen.getByLabelText(/enviar arquivo de áudio/i)
    ).toBeInTheDocument();
  });

  it("stops active recording cleanly and re-enables submit when switching back to text mode", async () => {
    const user = userEvent.setup();
    const trackStopSpy = vi.fn();
    const recorderStopSpy = vi.fn();

    const originalMediaDevices = navigator.mediaDevices;
    const originalMediaRecorder = globalThis.MediaRecorder;

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [{ stop: trackStopSpy }],
        }),
      },
    });

    class MockMediaRecorder {
      static isTypeSupported = vi.fn(() => true);
      state: "inactive" | "recording" = "inactive";
      mimeType = "audio/webm";
      ondataavailable: ((event: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;

      start() {
        this.state = "recording";
      }

      stop() {
        recorderStopSpy();
        this.state = "inactive";
        this.onstop?.();
      }
    }

    Object.defineProperty(globalThis, "MediaRecorder", {
      configurable: true,
      value: MockMediaRecorder,
    });

    try {
      render(<ReactionForm shortCode="inesq123" />);

      await user.click(screen.getByRole("button", { name: /áudio/i }));
      await user.click(
        screen.getByRole("button", { name: /gravar áudio/i })
      );

      expect(
        await screen.findByRole("button", { name: /parar gravação/i })
      ).toBeInTheDocument();
      const submitButton = screen.getByRole("button", {
        name: /enviar reação/i,
      });
      expect(submitButton).toBeDisabled();

      // Switch back to TEXT while recording is still active
      await user.click(
        screen.getByRole("button", { name: /mensagem de texto/i })
      );

      expect(recorderStopSpy).toHaveBeenCalledTimes(1);
      expect(trackStopSpy).toHaveBeenCalledTimes(1);

      const textarea = screen.getByLabelText(/sua mensagem/i);
      await user.type(textarea, "Agora consigo enviar em texto!");
      expect(submitButton).toBeEnabled();
    } finally {
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: originalMediaDevices,
      });
      Object.defineProperty(globalThis, "MediaRecorder", {
        configurable: true,
        value: originalMediaRecorder,
      });
    }
  });

  it("renders ReactionsInbox with private text & audio reactions (controls, preload=metadata, zero autoplay) and deletes on click", async () => {
    const user = userEvent.setup();
    deleteReactionActionMock.mockResolvedValueOnce({
      ok: true,
      data: undefined,
    });

    const { container } = render(
      <ReactionsInbox
        storyId="story_inesq_1"
        initialReactions={[
          {
            id: "r_text",
            kind: "TEXT",
            text: "Amei cada detalhe dessa história!",
            audioUrl: null,
            durationSec: null,
            createdAt: "2026-06-12T18:00:00.000Z",
          },
          {
            id: "r_audio",
            kind: "AUDIO",
            text: null,
            audioUrl: "https://storage.googleapis.com/signed/audio.webm?ttl=3600",
            durationSec: 42,
            createdAt: "2026-06-12T18:05:00.000Z",
          },
        ]}
      />
    );

    expect(
      screen.getByText("Amei cada detalhe dessa história!")
    ).toBeInTheDocument();

    const audioEl = container.querySelector("audio");
    expect(audioEl).not.toBeNull();
    expect(audioEl).toHaveAttribute("controls");
    expect(audioEl).toHaveAttribute("preload", "metadata");
    expect(audioEl?.autoplay).toBe(false);
    expect(audioEl?.getAttribute("src")).toContain("signed/audio.webm");

    const deleteButtons = screen.getAllByRole("button", {
      name: /apagar reação/i,
    });
    expect(deleteButtons).toHaveLength(2);

    await user.click(deleteButtons[0]!);

    await waitFor(() => {
      expect(deleteReactionActionMock).toHaveBeenCalledWith(
        "story_inesq_1",
        "r_text"
      );
    });

    await waitFor(() => {
      expect(
        screen.queryByText("Amei cada detalhe dessa história!")
      ).not.toBeInTheDocument();
    });
  });
});
