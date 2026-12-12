import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  MagicDraftActionState,
  NarrativeArcActionState,
  RewriteActionState,
} from "@/actions/ai";
import { StoryView } from "@/components/story/story-view";
import { casalOccasion } from "@/occasions/casal";
import { AiRewritePanel } from "./ai-rewrite-panel";
import { MagicDraftModal } from "./magic-draft-modal";
import { MomentSuggestions } from "./moment-suggestions";
import { MomentsEditor, type CreatorMoment } from "./moments-editor";
import { StoryCreatorShell } from "./story-creator-shell";

const mockRewriteMomentWithAiAction = vi.fn();
const mockGenerateMagicDraftAction = vi.fn();
const mockGenerateNarrativeArcAction = vi.fn();
const mockPersistMagicDraftAction = vi.fn();

vi.mock("@/actions/ai", () => ({
  rewriteMomentWithAiAction: (...args: unknown[]) =>
    mockRewriteMomentWithAiAction(...args),
  generateMagicDraftAction: (...args: unknown[]) =>
    mockGenerateMagicDraftAction(...args),
  generateNarrativeArcAction: (...args: unknown[]) =>
    mockGenerateNarrativeArcAction(...args),
  persistMagicDraftAction: (...args: unknown[]) =>
    mockPersistMagicDraftAction(...args),
}));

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

const mockSendResumeLinkAction = vi.fn();
const mockResendEditLinkAction = vi.fn();

vi.mock("@/actions/magic-link", () => ({
  sendResumeLinkAction: (...args: unknown[]) =>
    mockSendResumeLinkAction(...args),
  resendEditLinkAction: (...args: unknown[]) =>
    mockResendEditLinkAction(...args),
}));

const mockCreateCheckoutPixAction = vi.fn();
const mockCheckPaymentStatusAction = vi.fn();

vi.mock("@/actions/checkout", () => ({
  createCheckoutPixAction: (...args: unknown[]) =>
    mockCreateCheckoutPixAction(...args),
  checkPaymentStatusAction: (...args: unknown[]) =>
    mockCheckPaymentStatusAction(...args),
}));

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

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("AI Creator UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateDraftFieldsAction.mockResolvedValue({ ok: true, data: undefined });
    mockUpdateMomentAction.mockResolvedValue({ ok: true, data: undefined });
    mockAddMomentAction.mockResolvedValue({
      ok: true,
      data: { momentId: "m-new", position: 1 },
    });
    mockDeleteMomentAction.mockResolvedValue({ ok: true, data: undefined });
    mockReorderMomentsAction.mockResolvedValue({ ok: true, data: undefined });
  });

  describe("1. React 19 useActionState forms (zero onSubmit + disabled while isPending)", () => {
    it("uses action without onSubmit and disables submit while isPending in AiRewritePanel", async () => {
      const user = userEvent.setup();
      const deferred = createDeferred<RewriteActionState>();
      mockRewriteMomentWithAiAction.mockReturnValueOnce(deferred.promise);

      const { container } = render(
        <AiRewritePanel
          storyId="story-1"
          momentId="m-1"
          title="Nosso primeiro café"
          text="Ficamos conversando até o café fechar."
          tones={casalOccasion.ai.tones}
          onApplyVersion={vi.fn()}
        />
      );

      const form = container.querySelector("form");
      expect(form).not.toBeNull();
      expect(hasReactOnSubmitProp(form!)).toBe(false);

      const submitBtn = screen.getByRole("button", {
        name: /melhorar com ia/i,
      });
      expect(submitBtn).toBeEnabled();

      await user.click(submitBtn);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /gerando|melhorar com ia/i })
        ).toBeDisabled();
      });

      deferred.resolve({
        status: "success",
        versions: ["Versão 1", "Versão 2", "Versão 3"],
        tone: "romantico",
        remaining: 4,
      });

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /melhorar com ia/i })
        ).toBeEnabled();
      });
    });

    it("disables submit while generating and calls onDraftGenerated after streaming + persist in MagicDraftModal", async () => {
      const user = userEvent.setup();
      const onDraftGenerated = vi.fn();

      // Mock fetch to return a streaming SSE response
      const fetchDeferred = createDeferred<Response>();
      const originalFetch = globalThis.fetch;
      globalThis.fetch = vi.fn().mockReturnValueOnce(fetchDeferred.promise);

      mockPersistMagicDraftAction.mockResolvedValueOnce({
        ok: true,
        data: {
          moments: [
            {
              id: "m-gen-1",
              title: "O encontro",
              text: "Chovia na cafeteria.",
              date: null,
              position: 0,
            },
          ],
        },
      });

      render(
        <MagicDraftModal
          storyId="story-1"
          questions={casalOccasion.magicDraftQuestions}
          tones={casalOccasion.ai.tones}
          onDraftGenerated={onDraftGenerated}
        />
      );

      await user.click(
        screen.getByRole("button", { name: /rascunho mágico/i })
      );

      const dialog = await screen.findByRole("dialog");
      expect(
        within(dialog).getByRole("heading", { name: /rascunho mágico/i })
      ).toBeInTheDocument();

      for (const q of casalOccasion.magicDraftQuestions) {
        const input = within(dialog).getByLabelText(q.prompt);
        await user.type(input, `Resposta para ${q.id}`);
      }

      const submitBtn = within(dialog).getByRole("button", {
        name: /gerar rascunho mágico/i,
      });
      await user.click(submitBtn);

      await waitFor(() => {
        expect(
          within(dialog).getByRole("button", { name: /gerando/i })
        ).toBeDisabled();
      });

      // Resolve fetch with SSE stream containing the done event
      const sseBody = [
        `data: ${JSON.stringify({ status: "generating" })}\n\n`,
        `data: ${JSON.stringify({
          status: "done",
          data: {
            intro: "Nossa história começou num dia comum.",
            epilogue: "E ainda temos muito para viver.",
            moments: [
              { title: "O encontro", text: "Chovia na cafeteria.", date: null },
            ],
          },
          tone: "romantico",
          remaining: 0,
        })}\n\n`,
      ].join("");

      fetchDeferred.resolve(
        new Response(sseBody, {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        })
      );

      await waitFor(() => {
        expect(onDraftGenerated).toHaveBeenCalledWith(
          expect.objectContaining({
            intro: "Nossa história começou num dia comum.",
            epilogue: "E ainda temos muito para viver.",
          })
        );
      });

      expect(mockPersistMagicDraftAction).toHaveBeenCalledWith(
        "story-1",
        expect.objectContaining({
          intro: "Nossa história começou num dia comum.",
          epilogue: "E ainda temos muito para viver.",
        })
      );

      globalThis.fetch = originalFetch;
    });

    it("uses action without onSubmit and disables submit while isPending on narrative arc button", async () => {
      const user = userEvent.setup();
      const deferred = createDeferred<NarrativeArcActionState>();
      mockGenerateNarrativeArcAction.mockReturnValueOnce(deferred.promise);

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
            moments: [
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
                title: "Primeira viagem",
                text: "Fomos para a praia.",
                date: "Jul 2023",
                transition: null,
                photoUrl: null,
              },
            ],
            galleryPhotos: [],
          }}
        />
      );

      await user.click(screen.getByRole("button", { name: /2\. momentos/i }));
      // Arco narrativo agora abre pelo atalho "Arco com IA" da faixa de ajuda.
      await user.click(screen.getByRole("button", { name: /arco com ia/i }));

      const arcBtn = screen.getByRole("button", {
        name: /gerar abertura, transições e fecho/i,
      });
      const arcForm = arcBtn.closest("form");
      expect(arcForm).not.toBeNull();
      expect(hasReactOnSubmitProp(arcForm!)).toBe(false);

      await user.click(arcBtn);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /gerando arco narrativo/i })
        ).toBeDisabled();
      });

      deferred.resolve({
        status: "success",
        intro: "Uma história de amor real.",
        epilogue: "Para todos os dias que ainda virão.",
        transitions: [
          { momentId: "m-2", transition: "Meses depois, pegamos a estrada." },
        ],
        tone: "romantico",
        remaining: 2,
      });

      await waitFor(() => {
        expect(
          screen.getByText(/meses depois, pegamos a estrada\./i)
        ).toBeInTheDocument();
      });
    });
  });

  describe("2. AiRewritePanel versions, tone selection, and non-destructive apply", () => {
    it("displays 3 versions on 'Melhorar com IA', switches tone, and updates editable moment text on 'Usar esta versão' without closing editing", async () => {
      const user = userEvent.setup();
      mockRewriteMomentWithAiAction.mockResolvedValue({
        status: "success",
        versions: [
          "Versão romântica 1 sobre o café.",
          "Versão romântica 2 sobre o café.",
          "Versão romântica 3 sobre o café.",
        ],
        tone: "divertido",
        remaining: 4,
      } satisfies RewriteActionState);

      let currentMoments: CreatorMoment[] = [
        {
          id: "m-1",
          position: 0,
          title: "Primeiro café",
          text: "Texto original escrito por mim.",
          date: "Jan 2023",
          transition: null,
          photoUrl: null,
        },
      ];

      const onMomentsChange = vi.fn((next: CreatorMoment[]) => {
        currentMoments = next;
      });

      const { rerender } = render(
        <MomentsEditor
          storyId="story-1"
          moments={currentMoments}
          tones={casalOccasion.ai.tones}
          onMomentsChange={onMomentsChange}
        />
      );

      // Change tone to divertido
      const toneSelect = screen.getByLabelText(/tom da reescrita/i);
      await user.selectOptions(toneSelect, "divertido");

      await user.click(
        screen.getByRole("button", { name: /melhorar com ia/i })
      );

      // Verify action received the selected toneId
      await waitFor(() => {
        expect(mockRewriteMomentWithAiAction).toHaveBeenCalledTimes(1);
      });
      const submittedFormData = mockRewriteMomentWithAiAction.mock
        .calls[0]?.[1] as FormData;
      expect(submittedFormData.get("toneId")).toBe("divertido");
      expect(submittedFormData.get("text")).toBe(
        "Texto original escrito por mim."
      );

      // 3 versions displayed and original textarea NOT overwritten automatically
      expect(
        await screen.findByText("Versão romântica 1 sobre o café.")
      ).toBeInTheDocument();
      expect(
        screen.getByText("Versão romântica 2 sobre o café.")
      ).toBeInTheDocument();
      expect(
        screen.getByText("Versão romântica 3 sobre o café.")
      ).toBeInTheDocument();

      const momentTextarea = screen.getByLabelText(/^texto$/i);
      expect(momentTextarea).toHaveValue("Texto original escrito por mim.");

      // Click "Usar esta versão" on the second card
      const useButtons = screen.getAllByRole("button", {
        name: /usar esta versão/i,
      });
      expect(useButtons).toHaveLength(3);
      await user.click(useButtons[1]!);

      await waitFor(() => {
        expect(onMomentsChange).toHaveBeenCalledWith([
          expect.objectContaining({
            id: "m-1",
            text: "Versão romântica 2 sobre o café.",
          }),
        ]);
        expect(mockUpdateMomentAction).toHaveBeenCalledWith("story-1", "m-1", {
          text: "Versão romântica 2 sobre o café.",
        });
      });

      rerender(
        <MomentsEditor
          storyId="story-1"
          moments={currentMoments}
          tones={casalOccasion.ai.tones}
          onMomentsChange={onMomentsChange}
        />
      );

      // Editable textarea stays open and shows the chosen version
      const updatedTextarea = await screen.findByLabelText(/^texto$/i);
      await waitFor(() => {
        expect(updatedTextarea).toBeVisible();
        expect(updatedTextarea).toHaveValue("Versão romântica 2 sobre o café.");
      });
    });

    it("keeps the transition input mounted when cleared to empty string and persists null on blur", async () => {
      const user = userEvent.setup();
      let currentMoments: CreatorMoment[] = [
        {
          id: "m-1",
          position: 0,
          title: "Primeiro café",
          text: "Chovia lá fora.",
          date: "Jan 2023",
          transition: "E logo depois...",
          photoUrl: null,
        },
      ];

      const { rerender } = render(
        <MomentsEditor
          storyId="story-1"
          moments={currentMoments}
          tones={casalOccasion.ai.tones}
          onMomentsChange={(next) => {
            currentMoments = next;
            rerender(
              <MomentsEditor
                storyId="story-1"
                moments={currentMoments}
                tones={casalOccasion.ai.tones}
                onMomentsChange={(n) => {
                  currentMoments = n;
                }}
              />
            );
          }}
        />
      );

      const transitionInput = screen.getByLabelText(/^frase de transição$/i);
      expect(transitionInput).toHaveValue("E logo depois...");

      await user.clear(transitionInput);

      // Input must stay mounted with empty string so focus is not lost and onBlur can fire
      const stillMountedInput = screen.getByLabelText(/^frase de transição$/i);
      expect(stillMountedInput).toBeInTheDocument();
      expect(stillMountedInput).toHaveValue("");

      await user.tab();

      await waitFor(() => {
        expect(mockUpdateMomentAction).toHaveBeenCalledWith("story-1", "m-1", {
          transition: null,
        });
      });
    });
  });

  describe("3. Graceful unavailable and quota_exceeded states", () => {
    it("displays a friendly status notice on unavailable without breaking manual editing", async () => {
      const user = userEvent.setup();
      mockRewriteMomentWithAiAction.mockResolvedValue({
        status: "unavailable",
        message:
          "A IA está temporariamente indisponível. Você pode continuar escrevendo normalmente.",
      } satisfies RewriteActionState);

      let currentMoments: CreatorMoment[] = [
        {
          id: "m-1",
          position: 0,
          title: "Primeiro café",
          text: "Texto manual.",
          date: null,
          transition: null,
          photoUrl: null,
        },
      ];

      const onMomentsChange = vi.fn((next: CreatorMoment[]) => {
        currentMoments = next;
      });

      render(
        <MomentsEditor
          storyId="story-1"
          moments={currentMoments}
          tones={casalOccasion.ai.tones}
          onMomentsChange={onMomentsChange}
        />
      );

      await user.click(
        screen.getByRole("button", { name: /melhorar com ia/i })
      );

      const notice = await screen.findByRole("status");
      expect(notice).toHaveTextContent(/temporariamente indisponível/i);

      // Manual editor remains functional
      const textarea = screen.getByLabelText(/^texto$/i);
      expect(textarea).toBeEnabled();
      await user.type(textarea, " Mais detalhes.");
      expect(onMomentsChange).toHaveBeenCalled();
    });

    it("displays a friendly alert notice on quota_exceeded without breaking manual editing", async () => {
      const user = userEvent.setup();
      mockRewriteMomentWithAiAction.mockResolvedValue({
        status: "quota_exceeded",
        reason: "DRAFT_LIMIT",
        message:
          "Você atingiu o limite de reescritas gratuitas neste rascunho.",
      } satisfies RewriteActionState);

      render(
        <AiRewritePanel
          storyId="story-1"
          momentId="m-1"
          title="Primeiro café"
          text="Texto manual."
          tones={casalOccasion.ai.tones}
          onApplyVersion={vi.fn()}
        />
      );

      await user.click(
        screen.getByRole("button", { name: /melhorar com ia/i })
      );

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(/limite de reescritas gratuitas/i);
    });
  });

  describe("4. MomentSuggestions ('Garimpo de momentos esquecidos')", () => {
    it("renders all suggestions from casal.momentSuggestions and calls onSelectSuggestion(title) on click", async () => {
      const user = userEvent.setup();
      const onSelectSuggestion = vi.fn();

      render(
        <MomentSuggestions
          suggestions={casalOccasion.momentSuggestions}
          onSelectSuggestion={onSelectSuggestion}
        />
      );

      for (const suggestion of casalOccasion.momentSuggestions) {
        expect(
          screen.getByRole("button", { name: suggestion })
        ).toBeInTheDocument();
      }

      const target = casalOccasion.momentSuggestions[3]!;
      await user.click(screen.getByRole("button", { name: target }));

      expect(onSelectSuggestion).toHaveBeenCalledTimes(1);
      expect(onSelectSuggestion).toHaveBeenCalledWith(target);
    });
  });

  describe("5. StoryView narrative transitions", () => {
    it("renders moment.transition before the moment article when present", () => {
      render(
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
              id: "m-1",
              position: 0,
              title: "Primeiro café",
              text: "Nos conhecemos na chuva.",
              transition: null,
            },
            {
              id: "m-2",
              position: 1,
              title: "Primeira viagem",
              text: "Fomos para o litoral.",
              transition: "E poucos meses depois, pegamos a estrada juntos...",
            },
          ]}
        />
      );

      const transitionEl = screen.getByText(
        "E poucos meses depois, pegamos a estrada juntos..."
      );
      const momentHeading = screen.getByRole("heading", {
        name: "Primeira viagem",
      });

      // Transition must appear BEFORE the moment heading in DOM order
      expect(
        transitionEl.compareDocumentPosition(momentHeading) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    });
  });
});
