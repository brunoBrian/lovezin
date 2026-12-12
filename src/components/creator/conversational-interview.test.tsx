import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MagicDraftActionState } from "@/actions/ai";
import { casalOccasion } from "@/occasions/casal";
import { ConversationalInterview } from "./conversational-interview";
import { StoryCreatorShell } from "./story-creator-shell";

const mockRewriteMomentWithAiAction = vi.fn();
const mockGenerateMagicDraftAction = vi.fn();
const mockGenerateNarrativeArcAction = vi.fn();

vi.mock("@/actions/ai", () => ({
  rewriteMomentWithAiAction: (...args: unknown[]) =>
    mockRewriteMomentWithAiAction(...args),
  generateMagicDraftAction: (...args: unknown[]) =>
    mockGenerateMagicDraftAction(...args),
  generateNarrativeArcAction: (...args: unknown[]) =>
    mockGenerateNarrativeArcAction(...args),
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

function buildInitialStory(overrides: Record<string, unknown> = {}) {
  return {
    id: "story-1",
    shortCode: "abc12345",
    status: "DRAFT" as const,
    planId: null,
    editUntil: null,
    themeId: "classico" as const,
    recipientNames: [],
    creatorName: null,
    dedication: "",
    intro: null,
    epilogue: null,
    counterStartAt: null,
    musicUrl: null,
    creatorEmail: null,
    moments: [],
    galleryPhotos: [],
    ...overrides,
  };
}

describe("ConversationalInterview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateDraftFieldsAction.mockResolvedValue({ ok: true, data: undefined });
  });

  it("renders only the first question initially with progress 'Pergunta 1 de N' and zero onSubmit handlers", () => {
    const questions = casalOccasion.interview;
    const { container } = render(
      <ConversationalInterview
        questions={questions}
        answers={{}}
        onAnswerChange={vi.fn()}
        onOpenMagicDraft={vi.fn()}
      />
    );

    expect(screen.getByText(`Pergunta 1 de ${questions.length}`)).toBeInTheDocument();
    expect(screen.getByLabelText(questions[0]!.prompt)).toBeInTheDocument();

    for (const laterQuestion of questions.slice(1)) {
      expect(
        screen.queryByLabelText(laterQuestion.prompt)
      ).not.toBeInTheDocument();
    }

    expect(screen.getByRole("button", { name: /^anterior$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^próxima$/i })).toBeEnabled();

    const forms = container.querySelectorAll("form");
    forms.forEach((form) => {
      expect(hasReactOnSubmitProp(form)).toBe(false);
    });
  });

  it("navigates forward ('Próxima') and backward ('Anterior') across all questions while preserving answers and supports keyboard advance", async () => {
    const user = userEvent.setup();
    const questions = casalOccasion.interview;
    let answers: Record<string, string> = {};
    const onAnswerCommit = vi.fn();

    const { rerender } = render(
      <ConversationalInterview
        questions={questions}
        answers={answers}
        onAnswerChange={(id, value) => {
          answers = { ...answers, [id]: value };
          rerender(
            <ConversationalInterview
              questions={questions}
              answers={answers}
              onAnswerChange={(qid, val) => {
                answers = { ...answers, [qid]: val };
              }}
              onAnswerCommit={onAnswerCommit}
              onComplete={vi.fn()}
            />
          );
        }}
        onAnswerCommit={onAnswerCommit}
        onComplete={vi.fn()}
      />
    );

    const handleChange = (id: string, value: string) => {
      answers = { ...answers, [id]: value };
      rerender(
        <ConversationalInterview
          questions={questions}
          answers={answers}
          onAnswerChange={handleChange}
          onAnswerCommit={onAnswerCommit}
          onComplete={vi.fn()}
        />
      );
    };

    rerender(
      <ConversationalInterview
        questions={questions}
        answers={answers}
        onAnswerChange={handleChange}
        onAnswerCommit={onAnswerCommit}
        onComplete={vi.fn()}
      />
    );

    // Answer Q1 and press Enter to advance via keyboard
    const q1Input = screen.getByLabelText(questions[0]!.prompt);
    await user.type(q1Input, "Ana e Lucas{Enter}");

    expect(
      screen.getByText(`Pergunta 2 de ${questions.length}`)
    ).toBeInTheDocument();
    const q2Input = screen.getByLabelText(questions[1]!.prompt);
    expect(q2Input).toBeInTheDocument();
    expect(q2Input).toHaveAttribute("type", "date");
    expect(onAnswerCommit).toHaveBeenCalledWith(questions[0]!.id, "Ana e Lucas");

    // Answer Q2 and advance through remaining questions using Próxima
    fireEvent.change(q2Input, { target: { value: "2021-06-14" } });
    await user.click(screen.getByRole("button", { name: /^próxima$/i }));

    expect(
      screen.getByText(`Pergunta 3 de ${questions.length}`)
    ).toBeInTheDocument();
    await user.type(
      screen.getByLabelText(questions[2]!.prompt),
      "No café da esquina."
    );
    await user.click(screen.getByRole("button", { name: /^próxima$/i }));

    expect(
      screen.getByText(`Pergunta 4 de ${questions.length}`)
    ).toBeInTheDocument();
    await user.type(
      screen.getByLabelText(questions[3]!.prompt),
      "O jeito calmo de ouvir."
    );
    await user.click(screen.getByRole("button", { name: /^próxima$/i }));

    expect(
      screen.getByText(`Pergunta 5 de ${questions.length}`)
    ).toBeInTheDocument();
    await user.type(
      screen.getByLabelText(questions[4]!.prompt),
      "Obrigado por dividir a vida comigo."
    );

    // Go back all the way to Q1 and verify all answers were preserved
    await user.click(screen.getByRole("button", { name: /^anterior$/i }));
    expect(screen.getByLabelText(questions[3]!.prompt)).toHaveValue(
      "O jeito calmo de ouvir."
    );

    await user.click(screen.getByRole("button", { name: /^anterior$/i }));
    expect(screen.getByLabelText(questions[2]!.prompt)).toHaveValue(
      "No café da esquina."
    );

    await user.click(screen.getByRole("button", { name: /^anterior$/i }));
    expect(screen.getByLabelText(questions[1]!.prompt)).toHaveValue(
      "2021-06-14"
    );

    await user.click(screen.getByRole("button", { name: /^anterior$/i }));
    expect(screen.getByLabelText(questions[0]!.prompt)).toHaveValue(
      "Ana e Lucas"
    );
  });

  it("fires update callback immediately on input and offers shortcut to open Magic Draft", async () => {
    const user = userEvent.setup();
    const onAnswerChange = vi.fn();
    const onOpenMagicDraft = vi.fn();

    render(
      <ConversationalInterview
        questions={casalOccasion.interview}
        answers={{}}
        onAnswerChange={onAnswerChange}
        onOpenMagicDraft={onOpenMagicDraft}
      />
    );

    const input = screen.getByLabelText(casalOccasion.interview[0]!.prompt);
    await user.type(input, "Ana");

    expect(onAnswerChange).toHaveBeenCalledTimes(3);
    expect(onAnswerChange).toHaveBeenNthCalledWith(
      1,
      casalOccasion.interview[0]!.id,
      "A"
    );

    const shortcutBtn = screen.getByRole("button", {
      name: /prefiro gerar com rascunho mágico \(60s\)/i,
    });
    await user.click(shortcutBtn);
    expect(onOpenMagicDraft).toHaveBeenCalledTimes(1);
  });

  describe("StoryCreatorShell integration", () => {
    it("mirrors conversational answers in the live StoryView preview in real time and persists on step advance", async () => {
      const user = userEvent.setup();

      render(
        <StoryCreatorShell
          mode="create"
          occasion={casalOccasion}
          initialStory={buildInitialStory()}
        />
      );

      const preview = screen.getByRole("complementary", {
        name: /pré-visualização ao vivo/i,
      });

      // Q1: names -> mirrored in StoryView heading immediately
      const namesInput = screen.getByLabelText(
        casalOccasion.interview[0]!.prompt
      );
      await user.type(namesInput, "Ana e Lucas");
      expect(
        within(preview).getByRole("heading", { name: "Ana & Lucas" })
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /^próxima$/i }));
      await waitFor(() => {
        expect(mockUpdateDraftFieldsAction).toHaveBeenCalledWith("story-1", {
          recipientNames: ["Ana", "Lucas"],
        });
      });

      // Q2: start-date -> mirrored in RelationshipCounter inside StoryView preview
      const dateInput = screen.getByLabelText(
        casalOccasion.interview[1]!.prompt
      );
      fireEvent.change(dateInput, { target: { value: "2021-06-14" } });
      expect(within(preview).getByText("Juntos há")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /^próxima$/i }));

      // Q3: first-memory -> mirrored in StoryView Introdução
      const memoryInput = screen.getByLabelText(
        casalOccasion.interview[2]!.prompt
      );
      await user.type(memoryInput, "Nosso primeiro café na chuva.");
      expect(
        within(preview).getByText("Nosso primeiro café na chuva.")
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /^próxima$/i }));

      // Q4: favorite-detail -> mirrored in StoryView Epílogo
      const detailInput = screen.getByLabelText(
        casalOccasion.interview[3]!.prompt
      );
      await user.type(detailInput, "Seu sorriso logo cedo.");
      expect(
        within(preview).getByText("Seu sorriso logo cedo.")
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /^próxima$/i }));

      // Q5: dedication -> mirrored in StoryView Dedicatória
      const dedicationInput = screen.getByLabelText(
        casalOccasion.interview[4]!.prompt
      );
      await user.type(dedicationInput, "Te amo para sempre.");
      expect(
        within(preview).getByText("Te amo para sempre.")
      ).toBeInTheDocument();
    });

    it("opens MagicDraftModal from Step 1 shortcut and transitions to 'momentos' after generating", async () => {
      const user = userEvent.setup();
      mockGenerateMagicDraftAction.mockResolvedValue({
        status: "success",
        intro: "Tudo começou em uma tarde chuvosa.",
        epilogue: "E essa é apenas a primeira página.",
        moments: [
          {
            id: "m-magic-1",
            title: "Primeiro café",
            text: "Ficamos horas conversando.",
            date: null,
            position: 0,
          },
        ],
        tone: "romantico",
        remaining: 1,
      } satisfies MagicDraftActionState);

      render(
        <StoryCreatorShell
          mode="create"
          occasion={casalOccasion}
          initialStory={buildInitialStory()}
        />
      );

      await user.click(
        screen.getByRole("button", {
          name: /prefiro gerar com rascunho mágico \(60s\)/i,
        })
      );

      const dialog = await screen.findByRole("dialog");
      for (const q of casalOccasion.magicDraftQuestions) {
        await user.type(
          within(dialog).getByLabelText(q.prompt),
          `Resposta ${q.id}`
        );
      }

      await user.click(
        within(dialog).getByRole("button", { name: /gerar rascunho mágico/i })
      );

      await waitFor(() => {
        expect(
          screen.getByRole("heading", { name: /linha do tempo/i })
        ).toBeInTheDocument();
      });
      expect(screen.getByLabelText("Título")).toHaveValue("Primeiro café");
    });

    it("toggles 'Ver todos os campos' on Step 1 and provides quick direct-edit access from Revisão", async () => {
      const user = userEvent.setup();

      render(
        <StoryCreatorShell
          mode="create"
          occasion={casalOccasion}
          initialStory={buildInitialStory({
            recipientNames: ["Ana", "Lucas"],
            dedication: "Para sempre.",
          })}
        />
      );

      // Default in create mode is conversational interview
      expect(
        screen.getByLabelText(casalOccasion.interview[0]!.prompt)
      ).toHaveValue("Ana e Lucas");
      expect(screen.queryByLabelText("Nome 1")).not.toBeInTheDocument();

      await user.click(
        screen.getByRole("button", { name: /ver todos os campos/i })
      );

      expect(screen.getByLabelText("Nome 1")).toHaveValue("Ana");
      expect(screen.getByLabelText("Nome 2")).toHaveValue("Lucas");
      expect(
        screen.getByRole("textbox", { name: /dedicatória/i })
      ).toHaveValue("Para sempre.");

      // Jump to Revisão and use quick access back to all fields
      await user.click(screen.getByRole("button", { name: /4\. revisar/i }));
      await user.click(
        screen.getByRole("button", { name: /editar todos os campos/i })
      );

      expect(screen.getByLabelText("Nome 1")).toHaveValue("Ana");
    });

    it("syncs interviewAnswers when narrative arc updates intro and epilogue in Step 2", async () => {
      const user = userEvent.setup();
      mockGenerateNarrativeArcAction.mockResolvedValue({
        status: "success",
        intro: "Abertura gerada pelo arco narrativo.",
        epilogue: "Fecho gerado pelo arco narrativo.",
        transitions: [
          { momentId: "m-2", transition: "E logo depois..." },
        ],
        tone: "romantico",
        remaining: 2,
      });

      render(
        <StoryCreatorShell
          mode="create"
          occasion={casalOccasion}
          initialStory={buildInitialStory({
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
                text: "Fomos à praia.",
                date: "Jul 2023",
                transition: null,
                photoUrl: null,
              },
            ],
          })}
        />
      );

      await user.click(screen.getByRole("button", { name: /2\. momentos/i }));
      // Arco narrativo agora abre pelo atalho "Arco com IA" da faixa de ajuda.
      await user.click(screen.getByRole("button", { name: /arco com ia/i }));
      await user.click(
        screen.getByRole("button", {
          name: /gerar abertura, transições e fecho/i,
        })
      );

      await waitFor(() => {
        expect(
          screen.getByText(/abertura, transições e fecho atualizados/i)
        ).toBeInTheDocument();
      });
      await user.click(
        screen.getByRole("button", { name: /fechar arco narrativo/i })
      );

      // Return to Step 1 in guided interview mode and verify first-memory & favorite-detail synced
      await user.click(screen.getByRole("button", { name: /1\. para quem/i }));
      await user.click(
        await screen.findByRole("button", { name: /^próxima$/i })
      );
      await user.click(screen.getByRole("button", { name: /^próxima$/i }));

      expect(
        await screen.findByLabelText(casalOccasion.interview[2]!.prompt)
      ).toHaveValue("Abertura gerada pelo arco narrativo.");

      await user.click(screen.getByRole("button", { name: /^próxima$/i }));
      expect(
        await screen.findByLabelText(casalOccasion.interview[3]!.prompt)
      ).toHaveValue("Fecho gerado pelo arco narrativo.");
    });

    it("drives input type, field mapping, single-recipient view, and counter visibility from occasion config", async () => {
      const user = userEvent.setup();
      const singleNoCounterOccasion = {
        ...casalOccasion,
        id: "natal" as const,
        label: "Natal",
        fields: {
          recipientNames: {
            min: 1,
            max: 1,
            label: "Nome da família ou pessoa",
          },
          creatorName: true,
          counterDateLabel: "Data ignorada quando counter=none",
        },
        counter: {
          kind: "none" as const,
          label: "Sem contador",
        },
        interview: [
          {
            id: "custom-recipient",
            prompt: "Para quem é esta homenagem?",
            placeholder: "Ex.: Família Silva",
            required: true,
            inputType: "text" as const,
            field: "recipientNames" as const,
          },
          {
            id: "custom-intro",
            prompt: "Qual lembrança abre a noite?",
            placeholder: "Conte a cena...",
            required: true,
            inputType: "textarea" as const,
            field: "intro" as const,
          },
          {
            id: "custom-creator",
            prompt: "Quem assina?",
            placeholder: "Seu nome",
            required: false,
            inputType: "text" as const,
            field: "creatorName" as const,
          },
        ],
      };

      render(
        <StoryCreatorShell
          mode="create"
          occasion={singleNoCounterOccasion}
          initialStory={buildInitialStory()}
        />
      );

      const preview = screen.getByRole("complementary", {
        name: /pré-visualização ao vivo/i,
      });

      // Custom text question renders <input type="text"> and maps to recipientNames
      const recipientInput = screen.getByLabelText("Para quem é esta homenagem?");
      expect(recipientInput.tagName).toBe("INPUT");
      await user.type(recipientInput, "Família Silva");
      expect(
        within(preview).getByRole("heading", { name: "Família Silva" })
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /^próxima$/i }));
      await waitFor(() => {
        expect(mockUpdateDraftFieldsAction).toHaveBeenCalledWith("story-1", {
          recipientNames: ["Família Silva"],
        });
      });

      // Custom textarea question renders <textarea> and maps to intro
      const introInput = screen.getByLabelText("Qual lembrança abre a noite?");
      expect(introInput.tagName).toBe("TEXTAREA");
      await user.type(introInput, "A mesa cheia de risadas.");
      expect(
        within(preview).getByText("A mesa cheia de risadas.")
      ).toBeInTheDocument();

      // Switch to "Ver todos os campos": 1 input with occasion label, no Nome 2, no date counter
      await user.click(
        screen.getByRole("button", { name: /ver todos os campos/i })
      );

      expect(
        screen.getByLabelText("Nome da família ou pessoa")
      ).toHaveValue("Família Silva");
      expect(screen.queryByLabelText("Nome 2")).not.toBeInTheDocument();
      expect(
        screen.queryByLabelText("Data ignorada quando counter=none")
      ).not.toBeInTheDocument();
    });
  });
});
