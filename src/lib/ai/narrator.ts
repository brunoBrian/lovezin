import "server-only";
import { generateText, Output } from "ai";
import { z } from "zod";
import type { OccasionConfig, Tone } from "@/occasions/schema";
import {
  AiUnavailableError,
  estimateCostUsdMicros,
  getAiLanguageModel,
  type AiProviderName,
} from "./provider";

export class AiOutputValidationError extends Error {
  constructor(
    message = "A resposta da IA veio em um formato inesperado. Tente novamente.",
    options?: ErrorOptions
  ) {
    super(message, options);
    this.name = "AiOutputValidationError";
  }
}

export interface AiGenerationMeta {
  provider: AiProviderName;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsdMicros: number;
}

const RewriteOutputSchema = z.object({
  versions: z.array(z.string().trim().min(1)).length(3),
});

export type RewriteResult = {
  versions: [string, string, string];
};

const MagicDraftMomentSchema = z.object({
  title: z.string().trim().min(1),
  text: z.string().trim().min(1),
  date: z.string().trim().nullable(),
});

export const MagicDraftOutputSchema = z.object({
  intro: z.string().trim().min(1),
  moments: z.array(MagicDraftMomentSchema).min(3).max(8),
  epilogue: z.string().trim().min(1),
});

export type MagicDraftResult = {
  intro: string;
  moments: Array<{ title: string; text: string; date?: string | null }>;
  epilogue: string;
};

const NarrativeArcOutputSchema = z.object({
  intro: z.string().trim().min(1),
  epilogue: z.string().trim().min(1),
  transitions: z.array(
    z.object({
      momentId: z.string().trim().min(1),
      transition: z.string().trim().min(1),
    })
  ),
});

export type NarrativeArcResult = {
  intro: string;
  epilogue: string;
  transitions: Array<{ momentId: string; transition: string }>;
};

export interface GenerateMomentRewritesParams {
  occasion: OccasionConfig;
  tone: Tone;
  text: string;
  title?: string | null;
  date?: string | null;
  recipientNames?: string[];
  creatorName?: string | null;
}

export interface MagicDraftAnswer {
  questionId: string;
  prompt: string;
  answer: string;
}

export interface GenerateMagicDraftParams {
  occasion: OccasionConfig;
  tone: Tone;
  recipientNames: string[];
  creatorName?: string | null;
  answers: MagicDraftAnswer[];
}

export interface NarrativeArcMomentInput {
  id: string;
  title: string;
  text: string;
  date?: string | null;
}

export interface GenerateNarrativeArcParams {
  occasion: OccasionConfig;
  tone: Tone;
  recipientNames: string[];
  creatorName?: string | null;
  dedication?: string | null;
  moments: NarrativeArcMomentInput[];
}

const FIXED_NARRATOR_RULES = [
  "Escreva sempre em português do Brasil (PT-BR) natural, humano e fluido para leitura no celular.",
  "Preserve fielmente todos os fatos, nomes, datas, lugares e detalhes reais fornecidos pelo usuário.",
  "Não invente acontecimentos, datas, nomes ou detalhes que não estejam presentes no relato original.",
  "Evite clichês genéricos de cartão pronto e mantenha parágrafos concisos e emocionantes.",
];

export function buildNarratorSystemPrompt(
  occasion: OccasionConfig,
  tone: Tone
): string {
  const examplesBlock = occasion.ai.examples
    .map(
      (ex, index) =>
        `Exemplo ${index + 1}:\nEntrada: "${ex.input}"\nSaída: "${ex.output}"`
    )
    .join("\n\n");

  const rulesBlock = FIXED_NARRATOR_RULES.map((rule) => `- ${rule}`).join("\n");

  return [
    `Você é o narrador editorial do Recordarme para a ocasião "${occasion.label}".`,
    "",
    "Diretriz da ocasião:",
    occasion.ai.narratorBrief,
    "",
    `Tom escolhido: ${tone.label} — ${tone.description}`,
    "",
    "Regras obrigatórias:",
    rulesBlock,
    "",
    "Exemplos de estilo (few-shot):",
    examplesBlock,
  ].join("\n");
}

async function runStructuredGeneration<TSchema extends z.ZodTypeAny>(params: {
  system: string;
  prompt?: string;
  messages?: Parameters<typeof generateText>[0]["messages"];
  schema: TSchema;
  maxOutputTokens: number;
  env?: Record<string, string | undefined>;
}): Promise<{ data: z.infer<TSchema>; usage: AiGenerationMeta }> {
  const { model, config } = getAiLanguageModel(params.env);

  try {
    const promptOrMessages = params.messages
      ? { messages: params.messages }
      : { prompt: params.prompt ?? "" };

    const result = await generateText({
      model,
      system: params.system,
      ...promptOrMessages,
      output: Output.object({ schema: params.schema }),
      maxOutputTokens: params.maxOutputTokens,
      maxRetries: 0,
    });

    const parsed = params.schema.safeParse(result.output);
    if (!parsed.success) {
      throw new AiOutputValidationError(
        "A saída estruturada da IA não atendeu ao esquema esperado.",
        { cause: parsed.error }
      );
    }

    const inputTokens = result.usage.inputTokens ?? 0;
    const outputTokens = result.usage.outputTokens ?? 0;
    const costUsdMicros = estimateCostUsdMicros(
      config.modelId,
      inputTokens,
      outputTokens
    );

    return {
      data: parsed.data,
      usage: {
        provider: config.provider,
        model: config.modelId,
        inputTokens,
        outputTokens,
        costUsdMicros,
      },
    };
  } catch (error) {
    if (
      error instanceof AiUnavailableError ||
      error instanceof AiOutputValidationError
    ) {
      throw error;
    }

    const errName = error instanceof Error ? error.name : "";
    if (
      errName === "AI_NoObjectGeneratedError" ||
      errName === "AI_NoOutputGeneratedError" ||
      errName === "AI_JSONParseError" ||
      errName === "AI_TypeValidationError"
    ) {
      throw new AiOutputValidationError(
        "A resposta da IA veio malformada ou fora do esquema esperado.",
        { cause: error }
      );
    }

    throw error;
  }
}

export async function generateMomentRewrites(
  params: GenerateMomentRewritesParams
): Promise<RewriteResult & { usage: AiGenerationMeta }> {
  const system = buildNarratorSystemPrompt(params.occasion, params.tone);

  const contextLines: string[] = [];
  if (params.recipientNames && params.recipientNames.length > 0) {
    contextLines.push(
      `Destinatário(s): ${params.recipientNames.join(" e ")}`
    );
  }
  if (params.creatorName) {
    contextLines.push(`Quem está escrevendo: ${params.creatorName}`);
  }
  if (params.title) {
    contextLines.push(`Título do momento: ${params.title}`);
  }
  if (params.date) {
    contextLines.push(`Data informada: ${params.date}`);
  }

  const prompt = [
    "Reescreva o texto do momento abaixo em EXATAMENTE 3 versões distintas:",
    "1) Mais calorosa e envolvente",
    "2) Mais poética e imagética",
    "3) Mais direta e sincera",
    "",
    ...contextLines,
    "",
    "Texto original do usuário:",
    params.text,
  ].join("\n");

  const { data, usage } = await runStructuredGeneration({
    system,
    prompt,
    schema: RewriteOutputSchema,
    maxOutputTokens: 900,
  });

  return {
    versions: [data.versions[0]!, data.versions[1]!, data.versions[2]!],
    usage,
  };
}

export function buildMagicDraftPrompts(
  params: GenerateMagicDraftParams
): { system: string; prompt: string } {
  const system = buildNarratorSystemPrompt(params.occasion, params.tone);

  const answersBlock = params.answers
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.prompt}\nResposta: ${item.answer.trim()}`
    )
    .join("\n\n");

  const prompt = [
    "Com base nas respostas abaixo, crie um rascunho completo de história para o Recordarme contendo:",
    "- intro: abertura curta e envolvente (1 parágrafo)",
    "- moments: entre 3 e 5 momentos (cada um com title, text e date opcional apenas se mencionada pelo usuário)",
    "- epilogue: fechamento emocionante (1 parágrafo)",
    "",
    `Destinatário(s): ${params.recipientNames.join(" e ")}`,
    params.creatorName ? `Criador(a): ${params.creatorName}` : "",
    "",
    "Respostas do usuário:",
    answersBlock,
  ]
    .filter(Boolean)
    .join("\n");

  return { system, prompt };
}

export async function generateMagicDraft(
  params: GenerateMagicDraftParams
): Promise<MagicDraftResult & { usage: AiGenerationMeta }> {
  const { system, prompt } = buildMagicDraftPrompts(params);

  const { data, usage } = await runStructuredGeneration({
    system,
    prompt,
    schema: MagicDraftOutputSchema,
    maxOutputTokens: 1600,
  });

  return {
    intro: data.intro,
    moments: data.moments.map((m) => ({
      title: m.title,
      text: m.text,
      date: m.date ?? null,
    })),
    epilogue: data.epilogue,
    usage,
  };
}

/* ------------------------------------------------------------------ */
/*  Spell-check (Item 43) — free, no quota consumed                   */
/* ------------------------------------------------------------------ */

const SpellCheckOutputSchema = z.object({
  texts: z.array(z.string()),
});

export interface SpellCheckResult {
  texts: string[];
  usage: AiGenerationMeta;
}

export async function spellCheckTexts(
  texts: string[]
): Promise<SpellCheckResult> {
  const system = [
    "Você é um corretor ortográfico de português brasileiro (PT-BR).",
    "Corrija APENAS erros de ortografia, acentuação e pontuação.",
    "NÃO altere o estilo, a ordem das palavras, a estrutura ou o significado.",
    "NÃO adicione ou remova frases.",
    "Se o texto já estiver correto, retorne-o exatamente como está.",
    "Retorne a mesma quantidade de textos na mesma ordem.",
  ].join("\n");

  const prompt = [
    `Corrija a ortografia dos ${texts.length} textos abaixo. Retorne exatamente ${texts.length} textos corrigidos no array "texts":`,
    "",
    ...texts.map((t, i) => `[${i + 1}] ${t}`),
  ].join("\n");

  const { data, usage } = await runStructuredGeneration({
    system,
    prompt,
    schema: SpellCheckOutputSchema,
    maxOutputTokens: Math.max(500, texts.join("").length * 2),
  });

  return { texts: data.texts, usage };
}

export async function generateNarrativeArc(
  params: GenerateNarrativeArcParams
): Promise<NarrativeArcResult & { usage: AiGenerationMeta }> {
  const system = buildNarratorSystemPrompt(params.occasion, params.tone);

  const momentsBlock = params.moments
    .map(
      (m, idx) =>
        `[momentId: ${m.id}] Momento ${idx + 1}: ${m.title}${m.date ? ` (${m.date})` : ""}\n${m.text}`
    )
    .join("\n\n");

  const prompt = [
    "A partir dos momentos já escritos pelo usuário, crie um arco narrativo coeso contendo:",
    "- intro: abertura que apresenta a história sem repetir literalmente os momentos",
    "- transitions: uma frase curta de transição para cada momentId informado (use exatamente os momentId fornecidos)",
    "- epilogue: fechamento que amarrará a jornada inteira",
    "",
    `Destinatário(s): ${params.recipientNames.join(" e ")}`,
    params.creatorName ? `Criador(a): ${params.creatorName}` : "",
    params.dedication ? `Dedicatória atual: ${params.dedication}` : "",
    "",
    "Momentos da história:",
    momentsBlock,
  ]
    .filter(Boolean)
    .join("\n");

  const { data, usage } = await runStructuredGeneration({
    system,
    prompt,
    schema: NarrativeArcOutputSchema,
    maxOutputTokens: 1400,
  });

  return {
    intro: data.intro,
    epilogue: data.epilogue,
    transitions: data.transitions,
    usage,
  };
}

// --- New AI features: Poem/Letter, Photo Vision, Free-text Timeline, Admin Recovery ---

const PoemOrLetterOutputSchema = z.object({
  text: z.string().trim().min(1),
});

export interface GeneratePoemOrLetterParams {
  occasion: OccasionConfig;
  tone: Tone;
  style: "poem" | "letter";
  recipientNames: string[];
  creatorName?: string | null;
  dedication?: string | null;
  intro?: string | null;
  moments: Array<{ title: string; text: string; date?: string | null }>;
  extraNotes?: string | null;
}

export async function generatePoemOrLetter(
  params: GeneratePoemOrLetterParams
): Promise<{ text: string; usage: AiGenerationMeta }> {
  const system = buildNarratorSystemPrompt(params.occasion, params.tone);

  const momentsSummary = params.moments
    .slice(0, 12)
    .map(
      (m, i) =>
        `- Momento ${i + 1}: ${m.title}${m.date ? ` (${m.date})` : ""}${m.text ? ` — ${m.text.slice(0, 240)}` : ""}`
    )
    .join("\n");

  const styleInstruction =
    params.style === "poem"
      ? "Escreva um poema sob medida em português do Brasil, dividido em 3 a 5 estrofes curtas com ritmo natural e emocional (sem rimas forçadas ou clichês). Use quebras de linha entre versos e linhas em branco entre estrofes."
      : "Escreva uma carta final emocionante e íntima em português do Brasil, com 2 a 4 parágrafos curtos, como se fosse escrita à mão para ser lida no celular no encerramento do presente.";

  const prompt = [
    styleInstruction,
    "Use apenas os detalhes reais fornecidos abaixo — não invente fatos, datas ou nomes.",
    "",
    params.recipientNames.length > 0
      ? `Destinatário(s): ${params.recipientNames.join(" e ")}`
      : "",
    params.creatorName ? `Quem está escrevendo: ${params.creatorName}` : "",
    params.dedication ? `Dedicatória atual: ${params.dedication}` : "",
    params.intro ? `Abertura atual: ${params.intro}` : "",
    momentsSummary ? `Momentos vividos:\n${momentsSummary}` : "",
    params.extraNotes?.trim()
      ? `Pedido especial do autor: ${params.extraNotes.trim()}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const { data, usage } = await runStructuredGeneration({
    system,
    prompt,
    schema: PoemOrLetterOutputSchema,
    maxOutputTokens: 800,
  });

  return { text: data.text, usage };
}

const PhotoMomentOutputSchema = z.object({
  suggestions: z
    .array(
      z.object({
        title: z.string().trim().min(1),
        text: z.string().trim().min(1),
      })
    )
    .length(3),
});

export interface PhotoMomentSuggestion {
  title: string;
  text: string;
}

export interface GenerateMomentFromPhotoParams {
  occasion: OccasionConfig;
  tone: Tone;
  imageUrl: string;
  recipientNames: string[];
  creatorName?: string | null;
  hint?: string | null;
}

export async function generateMomentFromPhoto(
  params: GenerateMomentFromPhotoParams
): Promise<{
  suggestions: [PhotoMomentSuggestion, PhotoMomentSuggestion, PhotoMomentSuggestion];
  usage: AiGenerationMeta;
}> {
  const system = buildNarratorSystemPrompt(params.occasion, params.tone);

  const promptText = [
    "Observe com atenção esta fotografia e crie exatamente 3 opções diferentes de momento (título curto + texto emocionante de 2 a 4 frases) para a linha do tempo de uma história no Recordarme.",
    "Regras importantes:",
    "- Baseie-se no que realmente aparece na cena (ambiente, clima, gesto, expressão, objetos, luz) sem inventar nomes, datas ou cidades que não foram informados.",
    "- Varie levemente a abordagem entre as 3 opções: 1) mais íntima/afetiva, 2) mais poética/sensorial, 3) mais leve/espontânea.",
    params.recipientNames.length > 0
      ? `Destinatário(s): ${params.recipientNames.join(" e ")}`
      : "",
    params.creatorName ? `Quem está escrevendo: ${params.creatorName}` : "",
    params.hint?.trim()
      ? `Contexto informado pelo usuário: ${params.hint.trim()}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const { data, usage } = await runStructuredGeneration({
    system,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", image: new URL(params.imageUrl) },
          { type: "text", text: promptText },
        ],
      },
    ],
    schema: PhotoMomentOutputSchema,
    maxOutputTokens: 900,
  });

  return {
    suggestions: data.suggestions as [
      PhotoMomentSuggestion,
      PhotoMomentSuggestion,
      PhotoMomentSuggestion,
    ],
    usage,
  };
}

const FreeTextTimelineOutputSchema = z.object({
  moments: z.array(MagicDraftMomentSchema).min(2).max(8),
});

export interface GenerateTimelineFromFreeTextParams {
  occasion: OccasionConfig;
  tone: Tone;
  recipientNames: string[];
  creatorName?: string | null;
  freeText: string;
}

export async function generateTimelineFromFreeText(
  params: GenerateTimelineFromFreeTextParams
): Promise<{
  moments: Array<{ title: string; text: string; date: string | null }>;
  usage: AiGenerationMeta;
}> {
  const system = buildNarratorSystemPrompt(params.occasion, params.tone);

  const prompt = [
    "O usuário escreveu abaixo um relato livre (ou anotações soltas) sobre a história.",
    "Organize esse relato em uma linha do tempo com 2 a 8 momentos distintos e emocionantes, em ordem cronológica quando possível.",
    "Para cada momento, retorne:",
    "- title: título curto e marcante (3 a 8 palavras)",
    "- text: descrição envolvente em 2 a 4 frases, preservando todos os fatos reais do texto original",
    "- date: data ou período mencionado pelo usuário no formato YYYY-MM-DD se houver data exata, ou texto curto (ex.: 'Junho de 2023'), ou null se nenhuma data foi mencionada",
    "Não invente acontecimentos nem datas.",
    "",
    params.recipientNames.length > 0
      ? `Destinatário(s): ${params.recipientNames.join(" e ")}`
      : "",
    params.creatorName ? `Quem está escrevendo: ${params.creatorName}` : "",
    "",
    "Relato livre do usuário:",
    params.freeText,
  ]
    .filter(Boolean)
    .join("\n");

  const { data, usage } = await runStructuredGeneration({
    system,
    prompt,
    schema: FreeTextTimelineOutputSchema,
    maxOutputTokens: 1600,
  });

  return { moments: data.moments, usage };
}

const RecoveryMessagesOutputSchema = z.object({
  whatsappMessage: z.string().trim().min(1),
  emailSubject: z.string().trim().min(1),
  emailBody: z.string().trim().min(1),
});

export interface GenerateRecoveryMessagesParams {
  creatorName: string | null;
  recipientNames: string[];
  occasionLabel: string;
  status: "DRAFT" | "AWAITING_PAYMENT" | "PAID";
  photoCount: number;
  momentCount: number;
  hasDedication: boolean;
  discountPercent: number | null;
  shareUrl: string;
}

export interface RecoveryMessagesResult {
  whatsappMessage: string;
  emailSubject: string;
  emailBody: string;
}

export async function generateRecoveryMessages(
  params: GenerateRecoveryMessagesParams
): Promise<RecoveryMessagesResult & { usage: AiGenerationMeta }> {
  const system = [
    "Você escreve mensagens de recuperação de vendas humanas, calorosas e naturais em português do Brasil para o Recordarme (plataforma de presentes digitais personalizados).",
    "Evite linguagem robótica, sensacionalismo ou excesso de exclamações/emojis.",
    "Fale de pessoa para pessoa, citando detalhes reais do progresso da história (como nomes ou quantidade de fotos/momentos já salvos) para mostrar cuidado genuíno.",
    "Sempre inclua exatamente o link fornecido sem alterá-lo.",
  ].join("\n");

  const progressDetails: string[] = [];
  if (params.photoCount > 0) {
    progressDetails.push(
      `${params.photoCount} ${params.photoCount === 1 ? "foto" : "fotos"} já enviadas`
    );
  }
  if (params.momentCount > 0) {
    progressDetails.push(
      `${params.momentCount} ${params.momentCount === 1 ? "momento" : "momentos"} criados`
    );
  }
  if (params.hasDedication) {
    progressDetails.push("dedicatória já escrita");
  }

  const prompt = [
    "Gere duas mensagens personalizadas de recuperação para este rascunho:",
    "1) whatsappMessage: mensagem curta (3 a 5 linhas) para WhatsApp, simpática e direta, com o link no final.",
    "2) emailSubject: assunto de e-mail curto (até 65 caracteres), humano e com alta taxa de abertura.",
    "3) emailBody: corpo de e-mail curto (2 a 3 parágrafos), acolhedor, mencionando o progresso salvo e convidando a finalizar pelo link.",
    "",
    `Nome do criador(a): ${params.creatorName?.trim() || "(não informado)"}`,
    `Destinatário(s): ${params.recipientNames.length > 0 ? params.recipientNames.join(" e ") : "(não informado)"}`,
    `Ocasião: ${params.occasionLabel}`,
    `Etapa atual: ${params.status === "AWAITING_PAYMENT" ? "Gerou Pix mas ainda não concluiu o pagamento" : "Começou a montar o rascunho mas ainda não finalizou"}`,
    `Progresso salvo: ${progressDetails.length > 0 ? progressDetails.join(", ") : "rascunho inicial"}`,
    params.discountPercent && params.discountPercent > 0
      ? `Oferta exclusiva ativa: ${params.discountPercent}% OFF já aplicado automaticamente no link (válido por tempo limitado)`
      : "Sem cupom de desconto ativo (foco em ajudar a concluir e lembrar que tudo está salvo)",
    `Link exato para continuar: ${params.shareUrl}`,
  ].join("\n");

  const { data, usage } = await runStructuredGeneration({
    system,
    prompt,
    schema: RecoveryMessagesOutputSchema,
    maxOutputTokens: 700,
  });

  return {
    whatsappMessage: data.whatsappMessage,
    emailSubject: data.emailSubject,
    emailBody: data.emailBody,
    usage,
  };
}
