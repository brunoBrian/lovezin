import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mswServer } from "@/test/msw/server";

const {
  tellByAudioActionMock,
  requestUploadUrlActionMock,
  registerMediaActionMock,
  deleteMediaActionMock,
} = vi.hoisted(() => ({
  tellByAudioActionMock: vi.fn(),
  requestUploadUrlActionMock: vi.fn(),
  registerMediaActionMock: vi.fn(),
  deleteMediaActionMock: vi.fn(),
}));

vi.mock("@/actions/tell-by-audio", () => ({
  tellByAudioAction: tellByAudioActionMock,
}));

vi.mock("@/actions/story", () => ({
  requestUploadUrlAction: requestUploadUrlActionMock,
  registerMediaAction: registerMediaActionMock,
  deleteMediaAction: deleteMediaActionMock,
}));

import { StoryView } from "@/components/story/story-view";
import { TellByAudioPanel } from "./tell-by-audio-panel";

const TONES = [
  { id: "romantico", label: "Romântico", description: "Caloroso e afetuoso" },
  { id: "poetico", label: "Poético", description: "Lírico e imagético" },
];

describe("TellByAudioPanel & StoryView narration player", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses React 19 form action (zero onSubmit), requires LGPD checkbox, uploads via MSW and submits tellByAudioAction", async () => {
    const user = userEvent.setup();
    const uploadUrl = "https://storage.googleapis.com/upload/narration-1.webm";
    let putCalled = false;

    mswServer.use(
      http.put(uploadUrl, () => {
        putCalled = true;
        return new HttpResponse(null, { status: 200 });
      })
    );

    requestUploadUrlActionMock.mockResolvedValueOnce({
      ok: true,
      data: {
        uploadUrl,
        storageKey: "stories/story_1/audio/narration-1.webm",
        requiredHeaders: { "Content-Type": "audio/webm" },
      },
    });
    registerMediaActionMock.mockResolvedValueOnce({
      ok: true,
      data: { mediaId: "media_audio_1" },
    });
    tellByAudioActionMock.mockResolvedValueOnce({
      status: "success",
      transcript: "Fomos ao cinema no primeiro encontro.",
      versions: [
        "Versão calorosa: fomos ao cinema no primeiro encontro.",
        "Versão poética: as luzes do cinema testemunharam nosso início.",
        "Versão direta: nosso primeiro encontro foi no cinema.",
      ],
      audioMediaId: "media_audio_1",
      tone: "poetico",
      remaining: 2,
    });

    const onAddMomentFromText = vi.fn();

    const { container } = render(
      <TellByAudioPanel
        storyId="story_1"
        tones={TONES}
        mode="create"
        paidPlanId={null}
        onAddMomentFromText={onAddMomentFromText}
      />
    );

    const form = container.querySelector("form");
    expect(form).not.toBeNull();
    expect(form?.getAttribute("onsubmit")).toBeNull();

    // Upload audio via fallback file input
    const fileInput = screen.getByLabelText(/enviar arquivo de áudio/i);
    const audioFile = new File([new Uint8Array([1, 2, 3])], "historia.webm", {
      type: "audio/webm",
    });
    await user.upload(fileInput, audioFile);

    await waitFor(() => {
      expect(putCalled).toBe(true);
      expect(registerMediaActionMock).toHaveBeenCalledTimes(1);
    });

    // Playable audio appears with controls and zero autoplay
    const audioEl = container.querySelector("audio");
    expect(audioEl).not.toBeNull();
    expect(audioEl?.hasAttribute("controls")).toBe(true);
    expect(audioEl?.hasAttribute("autoplay")).toBe(false);

    // LGPD consent checkbox is required
    const checkbox = screen.getByRole("checkbox", {
      name: /lgpd|autorizo|transcrição/i,
    });
    expect(checkbox).toBeRequired();
    expect(checkbox).not.toBeChecked();

    // Submit button disabled until LGPD consent is checked
    const submitBtn = screen.getByRole("button", {
      name: /transcrever e lapidar/i,
    });
    expect(submitBtn).toBeDisabled();

    // Select tone synchronously
    const toneSelect = screen.getByLabelText(/tom/i);
    await user.selectOptions(toneSelect, "poetico");
    expect(toneSelect).toHaveValue("poetico");

    await user.click(checkbox);
    expect(submitBtn).toBeEnabled();

    await user.click(submitBtn);

    await waitFor(() => {
      expect(tellByAudioActionMock).toHaveBeenCalledTimes(1);
    });

    const submittedFormData = tellByAudioActionMock.mock.calls[0]?.[1] as
      | FormData
      | undefined;
    expect(submittedFormData?.get("storyId")).toBe("story_1");
    expect(submittedFormData?.get("audioMediaId")).toBe("media_audio_1");
    expect(submittedFormData?.get("toneId")).toBe("poetico");
    expect(submittedFormData?.get("lgpdConsent")).toBe("true");

    // Renders 3 selectable narrative versions
    expect(
      await screen.findByText(/Versão calorosa: fomos ao cinema/i)
    ).toBeInTheDocument();

    const addButtons = screen.getAllByRole("button", {
      name: /adicionar como momento/i,
    });
    expect(addButtons).toHaveLength(3);

    await user.click(addButtons[0]!);
    expect(onAddMomentFromText).toHaveBeenCalledWith(
      "Versão calorosa: fomos ao cinema no primeiro encontro."
    );
  });

  it("shows graceful unavailable notice while keeping recorded audio playable", async () => {
    const user = userEvent.setup();
    tellByAudioActionMock.mockResolvedValueOnce({
      status: "unavailable",
      audioMediaId: "media_audio_saved",
      message:
        "A transcrição automática está indisponível no momento. Seu áudio foi mantido salvo na história.",
    });

    const { container } = render(
      <TellByAudioPanel
        storyId="story_1"
        tones={TONES}
        mode="create"
        paidPlanId={null}
        initialAudio={{
          mediaId: "media_audio_saved",
          url: "https://storage.googleapis.com/public/narration.webm",
          durationSec: 45,
        }}
      />
    );

    const checkbox = screen.getByRole("checkbox", {
      name: /lgpd|autorizo|transcrição/i,
    });
    await user.click(checkbox);
    await user.click(
      screen.getByRole("button", { name: /transcrever e lapidar/i })
    );

    expect(
      await screen.findByText(/transcrição automática está indisponível/i)
    ).toBeInTheDocument();

    // Audio player remains mounted and playable with zero autoplay
    const audioEl = container.querySelector("audio");
    expect(audioEl).not.toBeNull();
    expect(audioEl?.getAttribute("src")).toBe(
      "https://storage.googleapis.com/public/narration.webm"
    );
    expect(audioEl?.hasAttribute("autoplay")).toBe(false);
  });

  it("shows Inesquecível upgrade vitrine in edit mode when plan does not allow tell-by-audio", async () => {
    const user = userEvent.setup();
    const onRequestUpgrade = vi.fn();

    render(
      <TellByAudioPanel
        storyId="story_1"
        tones={TONES}
        mode="edit"
        paidPlanId="essencial"
        onRequestUpgrade={onRequestUpgrade}
      />
    );

    expect(
      screen.getByRole("heading", { name: /conte por áudio \(inesquecível\)/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /fazer upgrade/i }));
    expect(onRequestUpgrade).toHaveBeenCalledWith("inesquecivel");
  });

  it("renders playable narration audio player in StoryView without autoplay", () => {
    const { container } = render(
      <StoryView
        occasion={{
          id: "casal",
          label: "História de Casal",
          counter: { kind: "time-together", label: "Juntos há" },
        }}
        themeId="classico"
        recipientNames={["Ana", "Lucas"]}
        dedication="Para sempre nós."
        moments={[]}
        narrationAudioUrl="https://storage.googleapis.com/public/narration.webm"
      />
    );

    expect(
      screen.getByText(/aperte para ouvir a história contada/i)
    ).toBeInTheDocument();

    const audioEl = container.querySelector("audio");
    expect(audioEl).not.toBeNull();
    expect(audioEl?.getAttribute("src")).toBe(
      "https://storage.googleapis.com/public/narration.webm"
    );
    expect(audioEl?.hasAttribute("controls")).toBe(true);
    expect(audioEl?.getAttribute("preload")).toBe("metadata");
    expect(audioEl?.hasAttribute("autoplay")).toBe(false);
  });
});
