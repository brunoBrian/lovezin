import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CheckoutState } from "@/actions/checkout";
import type { StoryPlanCheckInput } from "@/lib/plans";
import { casalOccasion } from "@/occasions/casal";
import { mswServer } from "@/test/msw/server";
import { CheckoutPanel } from "./checkout-panel";
import { MomentsEditor, type CreatorMoment } from "./moments-editor";
import { PhotoUploader, analyzeImageQuality } from "./photo-uploader";
import { StoryCreatorShell } from "./story-creator-shell";
import { ThemePicker } from "./theme-picker";

/** Botões no fim da etapa (a barra mobile repete os rótulos; ver toolbar). */
function momentosSection() {
  return within(screen.getByRole("region", { name: "Momentos" }));
}


const mockAddMomentAction = vi.fn();
const mockUpdateMomentAction = vi.fn();
const mockDeleteMomentAction = vi.fn();
const mockReorderMomentsAction = vi.fn();

vi.mock("@/actions/moments", () => ({
  addMomentAction: (...args: unknown[]) => mockAddMomentAction(...args),
  updateMomentAction: (...args: unknown[]) => mockUpdateMomentAction(...args),
  deleteMomentAction: (...args: unknown[]) => mockDeleteMomentAction(...args),
  reorderMomentsAction: (...args: unknown[]) =>
    mockReorderMomentsAction(...args),
}));

const mockCreateOrGetDraftAction = vi.fn();
const mockUpdateDraftFieldsAction = vi.fn();
const mockRequestUploadUrlAction = vi.fn();
const mockRegisterMediaAction = vi.fn();
const mockDeleteMediaAction = vi.fn();

vi.mock("@/actions/story", () => ({
  createOrGetDraftAction: (...args: unknown[]) =>
    mockCreateOrGetDraftAction(...args),
  updateDraftFieldsAction: (...args: unknown[]) =>
    mockUpdateDraftFieldsAction(...args),
  requestUploadUrlAction: (...args: unknown[]) =>
    mockRequestUploadUrlAction(...args),
  registerMediaAction: (...args: unknown[]) => mockRegisterMediaAction(...args),
  deleteMediaAction: (...args: unknown[]) => mockDeleteMediaAction(...args),
}));

const mockCreateCheckoutPixAction = vi.fn();
const mockCheckPaymentStatusAction = vi.fn();

vi.mock("@/actions/checkout", () => ({
  createCheckoutPixAction: (...args: unknown[]) =>
    mockCreateCheckoutPixAction(...args),
  checkPaymentStatusAction: (...args: unknown[]) =>
    mockCheckPaymentStatusAction(...args),
}));

const mockSendResumeLinkAction = vi.fn();
const mockResendEditLinkAction = vi.fn();

vi.mock("@/actions/magic-link", () => ({
  sendResumeLinkAction: (...args: unknown[]) =>
    mockSendResumeLinkAction(...args),
  resendEditLinkAction: (...args: unknown[]) =>
    mockResendEditLinkAction(...args),
}));

const EMPTY_PLAN_CHECK_INPUT: StoryPlanCheckInput = {
  momentCount: 0,
  photoCount: 0,
  themeIndexInOccasion: 0,
  hasMusic: false,
  hasAudioOrVideoMoment: false,
  hasSealedMoment: false,
};

function hasReactOnSubmitProp(form: HTMLFormElement): boolean {
  const reactPropsKey = Object.keys(form).find((k) =>
    k.startsWith("__reactProps$")
  );
  if (!reactPropsKey) return false;
  const props = (form as unknown as Record<string, Record<string, unknown>>)[
    reactPropsKey
  ];
  return typeof props?.onSubmit === "function";
}

describe("Creator UI components", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateDraftFieldsAction.mockResolvedValue({ ok: true, data: undefined });
    mockAddMomentAction.mockResolvedValue({
      ok: true,
      data: { momentId: "m-new", position: 2 },
    });
    mockUpdateMomentAction.mockResolvedValue({ ok: true, data: undefined });
    mockDeleteMomentAction.mockResolvedValue({ ok: true, data: undefined });
    mockDeleteMediaAction.mockResolvedValue({ ok: true, data: undefined });
    mockReorderMomentsAction.mockResolvedValue({ ok: true, data: undefined });
    mockSendResumeLinkAction.mockResolvedValue({
      status: "success",
      message: "Enviamos um link para o seu e-mail.",
    });
  });

  describe("React 19 form actions (no onSubmit handlers)", () => {
    it("uses action with useActionState on MomentsEditor, CheckoutPanel, and Resume forms without onSubmit", () => {
      const { container: momentsContainer } = render(
        <MomentsEditor
          storyId="story-1"
          moments={[]}
          onMomentsChange={vi.fn()}
        />
      );
      const momentsForm = momentsContainer.querySelector("form");
      expect(momentsForm).not.toBeNull();
      expect(hasReactOnSubmitProp(momentsForm!)).toBe(false);

      const { container: checkoutContainer } = render(
        <CheckoutPanel
          storyId="story-1"
          shortCode="abc12345"
          planCheckInput={EMPTY_PLAN_CHECK_INPUT}
          onPlanApplied={vi.fn()}
          onAdjust={vi.fn()}
        />
      );
      const checkoutForm = checkoutContainer.querySelector("form");
      expect(checkoutForm).not.toBeNull();
      expect(hasReactOnSubmitProp(checkoutForm!)).toBe(false);

      const { container: shellContainer } = render(
        <StoryCreatorShell
          mode="create"
          occasion={casalOccasion}
          initialStory={{
            id: "story-1",
            shortCode: "abc12345",
            status: "DRAFT",
            planId: null,
            editUntil: null,
            themeId: "classico",
            recipientNames: ["Ana", "Lucas"],
            creatorName: "Lucas",
            dedication: "Para sempre.",
            intro: null,
            epilogue: null,
            counterStartAt: null,
            musicUrl: null,
            creatorEmail: null,
            moments: [],
            galleryPhotos: [],
          }}
        />
      );
      const forms = shellContainer.querySelectorAll("form");
      expect(forms.length).toBeGreaterThan(0);
      forms.forEach((form) => {
        expect(hasReactOnSubmitProp(form)).toBe(false);
      });
    });
  });

  describe("MomentsEditor", () => {
    it("adds, removes, and reorders moments via accessible keyboard buttons", async () => {
      const user = userEvent.setup();
      const initialMoments: CreatorMoment[] = [
        {
          id: "m-1",
          position: 0,
          title: "Primeiro café",
          text: "Chovia lá fora.",
          date: "Jan 2023",
          transition: null,
          photoUrl: null,
        },
        {
          id: "m-2",
          position: 1,
          title: "Viagem à praia",
          text: "Sol o dia inteiro.",
          date: "Jul 2023",
          transition: null,
          photoUrl: null,
        },
      ];

      let currentMoments = initialMoments;
      const onMomentsChange = vi.fn((next: CreatorMoment[]) => {
        currentMoments = next;
      });

      const { rerender } = render(
        <MomentsEditor
          storyId="story-1"
          moments={currentMoments}
          onMomentsChange={onMomentsChange}
        />
      );

      // Reorder: move first moment down using accessible button
      const moveDownBtn = screen.getByRole("button", {
        name: /mover .*primeiro café.* para baixo/i,
      });
      await user.click(moveDownBtn);

      await waitFor(() => {
        expect(mockReorderMomentsAction).toHaveBeenCalledWith("story-1", [
          "m-2",
          "m-1",
        ]);
      });

      rerender(
        <MomentsEditor
          storyId="story-1"
          moments={currentMoments}
          onMomentsChange={onMomentsChange}
        />
      );

      // Move back up using accessible "Mover para cima" button
      const moveUpBtn = screen.getByRole("button", {
        name: /mover .*primeiro café.* para cima/i,
      });
      await user.click(moveUpBtn);

      await waitFor(() => {
        expect(mockReorderMomentsAction).toHaveBeenLastCalledWith("story-1", [
          "m-1",
          "m-2",
        ]);
      });

      rerender(
        <MomentsEditor
          storyId="story-1"
          moments={currentMoments}
          onMomentsChange={onMomentsChange}
        />
      );

      // Add a new moment via useActionState form
      const titleInput = screen.getByLabelText(/título do momento/i);
      const textInput = screen.getByLabelText(/conte esse momento/i);
      await user.type(titleInput, "Nosso apartamento");
      await user.type(textInput, "Primeira noite com pizza no chão.");
      await user.click(
        screen.getByRole("button", { name: /adicionar momento/i })
      );

      await waitFor(() => {
        expect(mockAddMomentAction).toHaveBeenCalledWith(
          "story-1",
          expect.objectContaining({
            title: "Nosso apartamento",
            text: "Primeira noite com pizza no chão.",
          })
        );
      });

      rerender(
        <MomentsEditor
          storyId="story-1"
          moments={currentMoments}
          onMomentsChange={onMomentsChange}
        />
      );

      // Remove a moment
      const removeBtn = screen.getByRole("button", {
        name: /remover .*viagem à praia/i,
      });
      await user.click(removeBtn);

      await waitFor(() => {
        expect(mockDeleteMomentAction).toHaveBeenCalledWith("story-1", "m-2");
      });
    });

    it("deletes previous Media row when replacing a moment's photo", async () => {
      const user = userEvent.setup();
      mswServer.use(
        http.put("https://upload.example.test/moment-photo-2", () => {
          return new HttpResponse(null, { status: 200 });
        })
      );
      mockRequestUploadUrlAction.mockResolvedValue({
        ok: true,
        data: {
          uploadUrl: "https://upload.example.test/moment-photo-2",
          storageKey: "stories/story-1/photo/moment-2.webp",
          requiredHeaders: { "Content-Type": "image/webp" },
        },
      });
      mockRegisterMediaAction.mockResolvedValue({
        ok: true,
        data: { mediaId: "media-new" },
      });
      mockDeleteMediaAction.mockResolvedValue({ ok: true, data: undefined });

      const onMomentsChange = vi.fn();
      const origCreateObjectURL = URL.createObjectURL;
      const origRevokeObjectURL = URL.revokeObjectURL;
      const origImage = window.Image;
      const origGetContext = HTMLCanvasElement.prototype.getContext;
      const origToBlob = HTMLCanvasElement.prototype.toBlob;

      URL.createObjectURL = vi.fn(() => "blob:processed-moment-2");
      URL.revokeObjectURL = vi.fn();
      window.Image = class MockImage {
        naturalWidth = 1000;
        naturalHeight = 800;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_val: string) {
          queueMicrotask(() => this.onload?.());
        }
      } as unknown as typeof window.Image;
      HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
        drawImage: vi.fn(),
        translate: vi.fn(),
        rotate: vi.fn(),
        getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(64 * 64 * 4).fill(180) })),
      })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.toBlob = vi.fn((cb: BlobCallback) => {
        cb(new Blob(["processed-webp"], { type: "image/webp" }));
      });

      try {
        render(
          <MomentsEditor
            storyId="story-1"
            moments={[
              {
                id: "m-1",
                position: 0,
                title: "Primeiro café",
                text: "Chovia lá fora.",
                photoUrl: "https://storage.googleapis.com/bucket/old.webp",
                photoMediaId: "media-old",
              },
            ]}
            onMomentsChange={onMomentsChange}
          />
        );

        const fileInput = screen.getByLabelText(/trocar foto do momento/i);
        await user.upload(
          fileInput,
          new File(["bytes"], "nova.jpg", { type: "image/jpeg" })
        );

        const uploadBtn = await screen.findByRole("button", {
          name: /enviar foto/i,
        });
        await user.click(uploadBtn);

        await waitFor(() => {
          expect(mockRegisterMediaAction).toHaveBeenCalledWith(
            "story-1",
            expect.objectContaining({
              role: "MOMENT",
              momentId: "m-1",
            })
          );
          expect(mockDeleteMediaAction).toHaveBeenCalledWith(
            "story-1",
            "media-old"
          );
          expect(onMomentsChange).toHaveBeenCalledWith([
            expect.objectContaining({
              id: "m-1",
              photoMediaId: "media-new",
              photoUrl: "blob:processed-moment-2",
            }),
          ]);
        });
      } finally {
        URL.createObjectURL = origCreateObjectURL;
        URL.revokeObjectURL = origRevokeObjectURL;
        window.Image = origImage;
        HTMLCanvasElement.prototype.getContext = origGetContext;
        HTMLCanvasElement.prototype.toBlob = origToBlob;
      }
    });

    it("removes a moment's photo via deleteMediaAction and clears photoUrl/photoMediaId", async () => {
      const user = userEvent.setup();
      let currentMoments: CreatorMoment[] = [
        {
          id: "m-1",
          position: 0,
          title: "Primeiro café",
          text: "Chovia lá fora.",
          photoUrl: "https://storage.googleapis.com/bucket/cafe.webp",
          photoMediaId: "media-cafe",
        },
      ];
      const onMomentsChange = vi.fn((next: CreatorMoment[]) => {
        currentMoments = next;
      });

      const { rerender } = render(
        <MomentsEditor
          storyId="story-1"
          moments={currentMoments}
          onMomentsChange={onMomentsChange}
        />
      );

      const removePhotoBtn = screen.getByRole("button", {
        name: /remover foto do momento primeiro café/i,
      });
      await user.click(removePhotoBtn);

      await waitFor(() => {
        expect(mockDeleteMediaAction).toHaveBeenCalledWith(
          "story-1",
          "media-cafe"
        );
        expect(onMomentsChange).toHaveBeenCalledWith([
          expect.objectContaining({
            id: "m-1",
            photoUrl: null,
            photoMediaId: null,
          }),
        ]);
      });

      rerender(
        <MomentsEditor
          storyId="story-1"
          moments={currentMoments}
          onMomentsChange={onMomentsChange}
        />
      );

      expect(
        screen.queryByRole("button", {
          name: /remover foto do momento primeiro café/i,
        })
      ).not.toBeInTheDocument();
    });

    it("removes a gallery photo in StoryCreatorShell Step 2 via deleteMediaAction and updates UI", async () => {
      const user = userEvent.setup();

      render(
        <StoryCreatorShell
          mode="create"
          occasion={casalOccasion}
          initialStory={{
            id: "story-1",
            shortCode: "abc12345",
            status: "DRAFT",
            planId: null,
            editUntil: null,
            themeId: "classico",
            recipientNames: ["Ana", "Lucas"],
            creatorName: "Lucas",
            dedication: "Para sempre.",
            intro: null,
            epilogue: null,
            counterStartAt: null,
            musicUrl: null,
            creatorEmail: null,
            moments: [],
            galleryPhotos: [
              {
                id: "gal-1",
                url: "https://storage.googleapis.com/bucket/gal-1.webp",
                alt: "Foto da praia",
              },
              {
                id: "gal-2",
                url: "https://storage.googleapis.com/bucket/gal-2.webp",
                alt: "Foto da serra",
              },
            ],
          }}
        />
      );

      await user.click(
        screen.getByRole("button", { name: /2\. momentos/i })
      );
      // Galeria fica na sub-etapa 2 de Momentos.
      await user.click(momentosSection().getByRole("button", { name: "Próximo: Galeria" }));

      const galleryList = screen.getByRole("list", {
        name: /fotos da galeria/i,
      });
      expect(within(galleryList).getAllByRole("listitem")).toHaveLength(2);

      const removeFirstBtn = within(galleryList).getByRole("button", {
        name: /remover foto 1 da galeria/i,
      });
      await user.click(removeFirstBtn);

      await waitFor(() => {
        expect(mockDeleteMediaAction).toHaveBeenCalledWith("story-1", "gal-1");
        expect(within(galleryList).getAllByRole("listitem")).toHaveLength(1);
      });
    });
  });

  describe("PhotoUploader", () => {
    it("displays gentle warnings when selected image has width < 800px or low luminance", async () => {
      const user = userEvent.setup();

      const lowQualityWarnings = analyzeImageQuality({
        width: 480,
        height: 360,
        avgLuminance: 28,
      });
      expect(lowQualityWarnings.lowResolution).toBe(true);
      expect(lowQualityWarnings.darkImage).toBe(true);
      expect(lowQualityWarnings.warnings.length).toBe(2);

      const goodQuality = analyzeImageQuality({
        width: 1600,
        height: 1200,
        avgLuminance: 140,
      });
      expect(goodQuality.warnings).toHaveLength(0);

      let uploadedHeaders: Record<string, string> | null = null;
      mswServer.use(
        http.put("https://upload.example.test/photo-1", ({ request }) => {
          uploadedHeaders = {
            "content-type": request.headers.get("content-type") ?? "",
            "x-goog-content-length-range":
              request.headers.get("x-goog-content-length-range") ?? "",
          };
          return new HttpResponse(null, { status: 200 });
        })
      );

      mockRequestUploadUrlAction.mockResolvedValue({
        ok: true,
        data: {
          uploadUrl: "https://upload.example.test/photo-1",
          storageKey: "stories/story-1/photo/1.webp",
          requiredHeaders: {
            "Content-Type": "image/webp",
            "x-goog-content-length-range": "0,10485760",
          },
        },
      });
      mockRegisterMediaAction.mockResolvedValue({
        ok: true,
        data: { mediaId: "media-1" },
      });

      const onUploaded = vi.fn();
      const origCreateObjectURL = URL.createObjectURL;
      URL.createObjectURL = vi.fn(() => "blob:processed-cropped-preview");

      try {
        render(
          <PhotoUploader
            storyId="story-1"
            role="GALLERY"
            onUploaded={onUploaded}
            analyzeImage={async () => ({
              width: 500,
              height: 400,
              avgLuminance: 30,
              previewUrl: "data:image/png;base64,iVBORw0KGgo=",
            })}
            processImage={async () => ({
              blob: new Blob(["fake-webp"], { type: "image/webp" }),
              width: 500,
              height: 400,
            })}
          />
        );

        const fileInput = screen.getByLabelText(/escolher foto/i);
        const fakeFile = new File(["bytes"], "escura.jpg", {
          type: "image/jpeg",
        });
        await user.upload(fileInput, fakeFile);

        // Gentle warnings for both low resolution (< 800px) and dark image
        expect(
          await screen.findByText(/baixa resolução/i)
        ).toBeInTheDocument();
        expect(screen.getByText(/um pouco escura/i)).toBeInTheDocument();

        // Rotate control is accessible
        const rotateBtn = screen.getByRole("button", { name: /girar 90/i });
        await user.click(rotateBtn);

        // Upload via MSW PUT with requiredHeaders and registerMediaAction
        const uploadBtn = screen.getByRole("button", { name: /enviar foto/i });
        await user.click(uploadBtn);

        await waitFor(() => {
          expect(mockRequestUploadUrlAction).toHaveBeenCalledWith(
            "story-1",
            expect.objectContaining({
              mimeType: "image/webp",
              role: "GALLERY",
            })
          );
          expect(uploadedHeaders).toEqual({
            "content-type": "image/webp",
            "x-goog-content-length-range": "0,10485760",
          });
          expect(mockRegisterMediaAction).toHaveBeenCalledWith(
            "story-1",
            expect.objectContaining({
              storageKey: "stories/story-1/photo/1.webp",
              kind: "PHOTO",
              role: "GALLERY",
            })
          );
          // Passes processed blob object URL rather than uncropped original previewUrl
          expect(onUploaded).toHaveBeenCalledWith(
            expect.objectContaining({
              mediaId: "media-1",
              url: "blob:processed-cropped-preview",
            })
          );
        });
      } finally {
        URL.createObjectURL = origCreateObjectURL;
      }
    });

    it("supports selecting and uploading multiple gallery photos at once via MSW", async () => {
      const user = userEvent.setup();
      let putCount = 0;

      mswServer.use(
        http.put("https://storage.test/upload-multi", () => {
          putCount += 1;
          return new HttpResponse(null, { status: 200 });
        })
      );

      let uploadSeq = 0;
      mockRequestUploadUrlAction.mockImplementation(async () => {
        uploadSeq += 1;
        return {
          ok: true,
          data: {
            uploadUrl: "https://storage.test/upload-multi",
            storageKey: `stories/story-1/photo/${uploadSeq}.webp`,
            requiredHeaders: { "content-type": "image/webp" },
            expiresAt: "2026-04-20T00:00:00.000Z",
          },
        };
      });

      let regSeq = 0;
      mockRegisterMediaAction.mockImplementation(async () => {
        regSeq += 1;
        return {
          ok: true,
          data: { mediaId: `media-multi-${regSeq}` },
        };
      });

      const onUploaded = vi.fn();
      const origCreateObjectURL = URL.createObjectURL;
      URL.createObjectURL = vi.fn(() => "blob:processed-multi");

      try {
        render(
          <PhotoUploader
            storyId="story-1"
            role="GALLERY"
            multiple
            label="Adicionar fotos à galeria"
            onUploaded={onUploaded}
            analyzeImage={async () => ({
              width: 1200,
              height: 900,
              avgLuminance: 140,
              previewUrl: "data:image/png;base64,iVBORw0KGgo=",
            })}
            processImage={async () => ({
              blob: new Blob(["fake-webp"], { type: "image/webp" }),
              width: 1200,
              height: 900,
            })}
          />
        );

        const fileInput = screen.getByLabelText(/adicionar fotos à galeria/i);
        expect(fileInput).toHaveAttribute("multiple");

        const file1 = new File(["bytes1"], "foto1.jpg", { type: "image/jpeg" });
        const file2 = new File(["bytes2"], "foto2.jpg", { type: "image/jpeg" });
        await user.upload(fileInput, [file1, file2]);

        expect(await screen.findByText("foto1.jpg")).toBeInTheDocument();
        expect(screen.getByText("foto2.jpg")).toBeInTheDocument();

        const uploadBtn = screen.getByRole("button", { name: /enviar 2 fotos/i });
        await user.click(uploadBtn);

        await waitFor(() => {
          expect(putCount).toBe(2);
          expect(onUploaded).toHaveBeenCalledTimes(2);
          expect(onUploaded).toHaveBeenNthCalledWith(
            1,
            expect.objectContaining({ mediaId: "media-multi-1" })
          );
          expect(onUploaded).toHaveBeenNthCalledWith(
            2,
            expect.objectContaining({ mediaId: "media-multi-2" })
          );
          expect(
            screen.getByText(/2 fotos enviadas com sucesso/i)
          ).toBeInTheDocument();
        });
      } finally {
        URL.createObjectURL = origCreateObjectURL;
      }
    });
  });

  describe("CheckoutPanel", () => {
    it("shows structured excess list and resolution actions when server returns excess", async () => {
      const user = userEvent.setup();
      const onAdjust = vi.fn();
      const onPlanApplied = vi.fn();

      const excessResponse: CheckoutState = {
        status: "excess",
        planId: "essencial",
        message: "Sua história ultrapassa alguns limites do plano escolhido.",
        excess: [
          {
            kind: "MOMENTS",
            current: 8,
            limit: 5,
            requiredPlan: "completo",
          },
          {
            kind: "MUSIC",
            current: true,
            limit: false,
            requiredPlan: "completo",
          },
        ],
      };

      mockCreateCheckoutPixAction.mockResolvedValue(excessResponse);

      // O servidor viu 8 momentos + música; o cliente estava defasado no
      // envio. A sugestão usa choosePlan sobre o conteúdo atual do cliente.
      const SERVER_CONTENT: StoryPlanCheckInput = {
        ...EMPTY_PLAN_CHECK_INPUT,
        momentCount: 8,
        hasMusic: true,
      };
      const panel = (input: StoryPlanCheckInput) => (
        <CheckoutPanel
          storyId="story-1"
          shortCode="abc12345"
          initialPlanId="essencial"
          initialEmail="lucas@example.com"
          planCheckInput={input}
          onPlanApplied={onPlanApplied}
          onAdjust={onAdjust}
        />
      );
      const { rerender } = render(panel(EMPTY_PLAN_CHECK_INPUT));

      await user.click(screen.getByRole("button", { name: /gerar pix/i }));
      await screen.findByRole("alert");
      rerender(panel(SERVER_CONTENT));

      const alert = await screen.findByRole("alert");
      expect(within(alert).getByText(/8 momentos/i)).toBeInTheDocument();
      expect(within(alert).getByText(/música/i)).toBeInTheDocument();

      // Rede de segurança do servidor usa o mesmo vocabulário do aviso
      // provisório: "Usar plano X" / "Voltar e ajustar".
      expect(
        within(alert).getByRole("button", { name: /usar plano completo/i })
      ).toBeInTheDocument();
      const removeItemsBtn = within(alert).getByRole("button", {
        name: /voltar e ajustar/i,
      });
      expect(removeItemsBtn).toBeInTheDocument();

      await user.click(removeItemsBtn);
      expect(onAdjust).toHaveBeenCalledTimes(1);
      // O plano ajustado ("essencial") chega via onPlanApplied.
      expect(onPlanApplied).toHaveBeenLastCalledWith("essencial");
      expect(onAdjust).toHaveBeenCalledWith(excessResponse.excess);
      // Mexer no plano torna o aviso do servidor obsoleto até o próximo Pix.
      expect(screen.queryByRole("alert")).toBeNull();

      rerender(panel(EMPTY_PLAN_CHECK_INPUT));
      await user.click(screen.getByRole("button", { name: /gerar pix/i }));
      await screen.findByRole("alert");
      rerender(panel(SERVER_CONTENT));
      const alertAgain = await screen.findByRole("alert");
      await user.click(
        within(alertAgain).getByRole("button", { name: /usar plano completo/i })
      );
      expect(onPlanApplied).toHaveBeenLastCalledWith("completo");
      const completoRadio = screen.getByRole("radio", {
        name: /completo/i,
      }) as HTMLInputElement;
      expect(completoRadio.checked).toBe(true);
    });

    it("polls checkPaymentStatusAction every 3s until APPROVED and renders link to published story", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const user = userEvent.setup({
        advanceTimers: (ms) => vi.advanceTimersByTime(ms),
      });
      const onPaymentApproved = vi.fn();

      mockCreateCheckoutPixAction.mockResolvedValue({
        status: "created",
        paymentId: "pay-1",
        mpPaymentId: "mp-1",
        kind: "PURCHASE",
        planId: "completo",
        fromPlanId: null,
        amountCents: 3490,
        pixQrCode: "iVBORw0KGgo=",
        pixCopyPaste: "000201010212...",
        expiresAt: new Date(Date.now() + 1800_000).toISOString(),
      });
      mockCheckPaymentStatusAction
        .mockResolvedValueOnce({ status: "PENDING" })
        .mockResolvedValueOnce({ status: "APPROVED" });

      try {
        render(
          <CheckoutPanel
            storyId="story-1"
            shortCode="abc12345"
            initialEmail="lucas@example.com"
            planCheckInput={EMPTY_PLAN_CHECK_INPUT}
            onPlanApplied={vi.fn()}
            onAdjust={vi.fn()}
            onPaymentApproved={onPaymentApproved}
          />
        );

        await user.click(screen.getByRole("button", { name: /gerar pix/i }));
        expect(
          await screen.findByText(/aguardando confirmação do pagamento/i)
        ).toBeInTheDocument();

        await vi.advanceTimersByTimeAsync(3000);
        expect(mockCheckPaymentStatusAction).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(3000);
        const confirmation = await screen.findByRole("region", {
          name: "Pagamento confirmado",
        });
        expect(
          within(confirmation).getByRole("heading", {
            name: "Carta lacrada! Sua história está no ar.",
          })
        ).toBeInTheDocument();
        expect(
          confirmation.querySelector('[data-testid="brand-seal-disc"]')
        ).not.toBeNull();
        expect(onPaymentApproved).toHaveBeenCalledWith("completo");
        expect(
          screen.getByRole("link", { name: /ver minha história/i })
        ).toHaveAttribute("href", "/h/abc12345");
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe("Post-purchase editor upgrade vitrine", () => {
    it("displays upgrade offer (+R$ 15) when selecting a Completo-only theme on a paid Essencial story", async () => {
      const user = userEvent.setup();
      const onRequestUpgrade = vi.fn();

      render(
        <ThemePicker
          occasionId="casal"
          themes={casalOccasion.themes}
          selectedThemeId="classico"
          mode="edit"
          paidPlanId="essencial"
          onSelectTheme={vi.fn()}
          onRequestUpgrade={onRequestUpgrade}
        />
      );

      // Cinema is index 2 in casal.themes (essencial allows maxThemes: 2 -> classico, polaroid)
      const cinemaCard = screen.getByRole("button", { name: /cinema/i });
      expect(cinemaCard).toHaveTextContent(/disponível no completo/i);
      expect(cinemaCard).toHaveTextContent(/\+R\$\s*15/);

      await user.click(cinemaCard);

      const upgradeRegion = screen.getByRole("region", {
        name: /oferta de upgrade de tema/i,
      });
      expect(upgradeRegion).toHaveTextContent(
        /você está criando no plano essencial.*cinema faz parte do completo.*\+R\$\s*15/i
      );

      const upgradeCta = screen.getByRole("button", {
        name: /fazer upgrade para completo/i,
      });
      await user.click(upgradeCta);
      expect(onRequestUpgrade).toHaveBeenCalledWith("completo");
    });

    it("locks editing and offers upgrade (+R$ 15) when Essencial editUntil has expired", () => {
      render(
        <StoryCreatorShell
          mode="edit"
          occasion={casalOccasion}
          initialStory={{
            id: "story-1",
            shortCode: "abc12345",
            status: "PAID",
            planId: "essencial",
            editUntil: "2020-01-01T00:00:00.000Z",
            themeId: "classico",
            recipientNames: ["Ana", "Lucas"],
            creatorName: "Lucas",
            dedication: "Para sempre.",
            intro: null,
            epilogue: null,
            counterStartAt: null,
            musicUrl: null,
            creatorEmail: "lucas@example.com",
            moments: [],
            galleryPhotos: [],
          }}
        />
      );

      expect(screen.getByRole("alert")).toHaveTextContent(
        /prazo de edição de 30 dias.*encerrou/i
      );
      expect(
        screen.getByRole("button", { name: /desbloquear edição eterna.*\+R\$\s*15/i })
      ).toBeInTheDocument();
      expect(screen.getByLabelText("Nome 1")).toBeDisabled();
      expect(
        screen.getAllByRole("button", { name: /Ver como presente/i })
      ).toHaveLength(1);
    });

    it("updates sealed unlockAt locally on change (allowing empty string) and persists only on blur", async () => {
      const user = userEvent.setup();
      const onMomentsChange = vi.fn();

      render(
        <MomentsEditor
          storyId="story-1"
          mode="edit"
          paidPlanId="inesquecivel"
          moments={[
            {
              id: "m-sealed-1",
              position: 0,
              kind: "SEALED",
              unlockAt: "2028-06-12T15:30:00.000Z",
              title: "Carta futura",
              text: "Texto secreto",
              date: null,
              transition: null,
              photoUrl: null,
              photoMediaId: null,
            },
          ]}
          onMomentsChange={onMomentsChange}
        />
      );

      const unlockInput = screen.getByLabelText(
        "Data e hora de abertura da carta"
      ) as HTMLInputElement;

      await user.clear(unlockInput);
      expect(unlockInput.value).toBe("");
      expect(mockUpdateMomentAction).not.toHaveBeenCalled();

      await user.type(unlockInput, "2029-01-15T10:00");
      expect(unlockInput.value).toBe("2029-01-15T10:00");
      expect(mockUpdateMomentAction).not.toHaveBeenCalled();

      await user.tab();
      await waitFor(() => {
        expect(mockUpdateMomentAction).toHaveBeenCalledTimes(1);
      });
      expect(mockUpdateMomentAction).toHaveBeenCalledWith(
        "story-1",
        "m-sealed-1",
        {
          kind: "SEALED",
          unlockAt: new Date("2029-01-15T10:00").toISOString(),
        }
      );
    });
  });
  describe("Etapas sem Plano", () => {
    const baseStory = {
      id: "story-1",
      shortCode: "abc12345",
      status: "DRAFT" as const,
      planId: null,
      editUntil: null,
      themeId: "classico" as const,
      recipientNames: ["Ana", "Lucas"],
      creatorName: "Lucas",
      dedication: "Para sempre.",
      intro: null,
      epilogue: null,
      counterStartAt: null,
      musicUrl: null,
      creatorEmail: null,
      moments: [],
      galleryPhotos: [],
    };

    beforeEach(() => {
      mockCreateOrGetDraftAction.mockResolvedValue({
        ok: true,
        data: { storyId: "story-new", shortCode: "new12345" },
      });
    });

    it("nova história abre em Para quem e não tem etapa Plano", async () => {
      render(
        <StoryCreatorShell
          mode="create"
          occasion={casalOccasion}
          initialStory={null}
        />
      );

      const nav = screen.getByRole("navigation", {
        name: /etapas da criação/i,
      });
      expect(
        within(nav).queryByRole("button", { name: /plano/i })
      ).toBeNull();
      expect(within(nav).getAllByRole("button")).toHaveLength(4);
      expect(
        within(nav).getByRole("button", { name: /^1\. para quem/i })
      ).toHaveAttribute("aria-current", "step");
      // Para quem abre na entrevista guiada (primeira pergunta da ocasião)
      expect(
        await screen.findByLabelText(/qual é o nome de vocês dois/i)
      ).toBeInTheDocument();
    });

    it("entrevista ativa: barra sem Próximo", async () => {
      render(
        <StoryCreatorShell
          mode="create"
          occasion={casalOccasion}
          initialStory={{ ...baseStory, counterStartAt: "2020-02-14" }}
        />
      );

      const bar = screen.getByRole("toolbar", { name: /ações da etapa/i });
      expect(
        within(bar).queryByRole("button", { name: /próxim|continuar/i })
      ).toBeNull();
      expect(
        within(bar).getByRole("button", { name: /prévia/i })
      ).toBeInTheDocument();
      // Para quem é a primeira etapa: sem Voltar.
      expect(within(bar).queryByRole("button", { name: /voltar/i })).toBeNull();

      // Na visão "todos os campos" a ação principal é Continuar para Momentos.
      const user = userEvent.setup();
      await user.click(
        screen.getByRole("button", { name: /ver todos os campos/i })
      );
      await user.click(
        within(bar).getByRole("button", { name: /continuar para momentos/i })
      );
      expect(screen.getByText("Momentos · 1 de 3")).toBeInTheDocument();
    });

    it("última etapa se chama Revisar e pagar", () => {
      render(
        <StoryCreatorShell
          mode="create"
          occasion={casalOccasion}
          initialStory={null}
        />
      );
      expect(
        screen.getByRole("button", { name: /4\. revisar e pagar/i })
      ).toBeInTheDocument();
    });

    it("momentos concluído mostra estado acessível", async () => {
      const user = userEvent.setup();
      render(
        <StoryCreatorShell
          mode="create"
          occasion={casalOccasion}
          initialStory={{
            ...baseStory,
            moments: [
              {
                id: "m-1",
                position: 0,
                title: "Primeiro encontro",
                text: "Foi lindo.",
              },
            ],
          }}
        />
      );

      await user.click(screen.getByRole("button", { name: /3\. aparência/i }));
      expect(
        screen.getByRole("button", { name: /2\. momentos, concluída/i })
      ).toBeInTheDocument();
    });

    it("modo edição pago: última etapa Revisar", async () => {
      const user = userEvent.setup();
      render(
        <StoryCreatorShell
          mode="edit"
          occasion={casalOccasion}
          initialStory={{
            ...baseStory,
            status: "PAID",
            planId: "completo",
            editUntil: null,
            creatorEmail: "lucas@example.com",
          }}
        />
      );

      expect(
        screen.queryByRole("button", { name: /revisar e pagar/i })
      ).toBeNull();
      await user.click(screen.getByRole("button", { name: /^4\. revisar/i }));
      expect(
        screen.getByRole("button", { name: /4\. revisar$/i })
      ).toHaveAttribute("aria-current", "step");
    });

    it("?plano=essencial bloqueia música com aviso do Essencial", async () => {
      const user = userEvent.setup();
      render(
        <StoryCreatorShell
          mode="create"
          occasion={casalOccasion}
          initialPlanId="essencial"
          initialStory={baseStory}
        />
      );

      await user.click(screen.getByRole("button", { name: /3\. aparência/i }));
      expect(
        screen.getAllByText(/Você está criando no plano Essencial\./).length
      ).toBeGreaterThan(0);
    });

    it("Revisar e pagar: planos antes das opções de entrega", async () => {
      const user = userEvent.setup();
      render(
        <StoryCreatorShell
          mode="create"
          occasion={casalOccasion}
          initialStory={baseStory}
        />
      );

      await user.click(
        screen.getByRole("button", { name: /4\. revisar e pagar/i })
      );
      const plans = screen.getByRole("region", { name: /escolha seu plano/i });
      const delivery = screen.getByText("Opções de entrega");
      expect(
        plans.compareDocumentPosition(delivery) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
      expect(within(plans).getByRole("radio", { name: /essencial/i })).toBeInTheDocument();
      expect(
        within(plans).queryByRole("button", { name: /alterar plano/i })
      ).toBeNull();
      // Opções de entrega recolhidas por padrão quando nada está configurado
      expect(delivery.closest("details")).not.toHaveAttribute("open");
    });

    it("Opções de entrega abertas quando já há PIN configurado", async () => {
      const user = userEvent.setup();
      render(
        <StoryCreatorShell
          mode="create"
          occasion={casalOccasion}
          initialStory={{ ...baseStory, hasSurprisePin: true }}
        />
      );

      await user.click(
        screen.getByRole("button", { name: /4\. revisar e pagar/i })
      );
      expect(
        screen.getByText("Opções de entrega").closest("details")
      ).toHaveAttribute("open");
    });

    it("Voltar e ajustar leva à linha do tempo de Momentos", async () => {
      const user = userEvent.setup();
      const manyMoments = Array.from({ length: 12 }, (_, i) => ({
        id: `m-${i}`,
        position: i,
        title: `Momento ${i + 1}`,
        text: "Texto.",
      }));
      render(
        <StoryCreatorShell
          mode="create"
          occasion={casalOccasion}
          initialStory={{ ...baseStory, moments: manyMoments }}
        />
      );

      await user.click(
        screen.getByRole("button", { name: /4\. revisar e pagar/i })
      );
      await user.click(screen.getByRole("radio", { name: /essencial/i }));
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Sua história tem 12 momentos (o plano Essencial permite até 5)."
      );
      await user.click(screen.getByRole("button", { name: "Voltar e ajustar" }));

      expect(
        screen.getByRole("button", { name: /^2\. momentos/i })
      ).toHaveAttribute("aria-current", "step");
    });

    it("modo edição Inesquecível não mostra pagamento", async () => {
      const user = userEvent.setup();
      render(
        <StoryCreatorShell
          mode="edit"
          occasion={casalOccasion}
          initialStory={{
            ...baseStory,
            status: "PAID",
            planId: "inesquecivel",
            editUntil: null,
            creatorEmail: "lucas@example.com",
          }}
        />
      );

      await user.click(screen.getByRole("button", { name: /^4\. revisar/i }));
      expect(
        screen.queryByRole("region", { name: /escolha seu plano|seu plano/i })
      ).toBeNull();
      expect(screen.queryByRole("button", { name: /gerar pix/i })).toBeNull();
      expect(screen.queryByRole("radio")).toBeNull();
      expect(screen.getByText(/plano máximo/i)).toBeInTheDocument();
    });

    it("modo edição Completo mostra o upgrade na seção de planos", async () => {
      const user = userEvent.setup();
      render(
        <StoryCreatorShell
          mode="edit"
          occasion={casalOccasion}
          initialStory={{
            ...baseStory,
            status: "PAID",
            planId: "completo",
            editUntil: null,
            creatorEmail: "lucas@example.com",
          }}
        />
      );

      await user.click(screen.getByRole("button", { name: /^4\. revisar/i }));
      const plans = screen.getByRole("region", { name: /seu plano/i });
      expect(
        within(plans).getByText(/faça upgrade do seu plano/i)
      ).toBeInTheDocument();
    });
  });
});
