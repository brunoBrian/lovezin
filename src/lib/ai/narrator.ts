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
  prompt: string;
  schema: TSchema;
  maxOutputTokens: number;
  env?: Record<string, string | undefined>;
}): Promise<{ data: z.infer<TSchema>; usage: AiGenerationMeta }> {
  const { model, config } = getAiLanguageModel(params.env);

  try {
    const result = await generateText({
      model,
      system: params.system,
      prompt: params.prompt,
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
