import { z } from "zod";
import { THEME_IDS } from "@/themes/tokens";

export const OCCASION_IDS = [
  "casal",
  "maes",
  "pais",
  "natal",
  "amizade",
  "aniversario",
  "meu-pet",
] as const;

export const OccasionIdSchema = z.enum(OCCASION_IDS);
export type OccasionId = z.infer<typeof OccasionIdSchema>;

export const ThemeIdSchema = z.enum(THEME_IDS);

export const CounterKindSchema = z.enum([
  "time-together",
  "days-since",
  "age",
  "countdown",
  "none",
]);
export type CounterKind = z.infer<typeof CounterKindSchema>;

export const InterviewFieldSchema = z.enum([
  "recipientNames",
  "counterStartAt",
  "intro",
  "epilogue",
  "dedication",
  "creatorName",
]);
export type InterviewField = z.infer<typeof InterviewFieldSchema>;

export const QuestionInputTypeSchema = z.enum(["text", "textarea", "date"]);
export type QuestionInputType = z.infer<typeof QuestionInputTypeSchema>;

export const QuestionSchema = z.object({
  id: z.string().min(1),
  prompt: z.string().min(1),
  placeholder: z.string().min(1),
  helperText: z.string().min(1).optional(),
  required: z.boolean().default(true),
  inputType: QuestionInputTypeSchema.default("textarea"),
  field: InterviewFieldSchema.optional(),
});
export type Question = z.infer<typeof QuestionSchema>;

export const ToneSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  description: z.string().min(1),
});
export type Tone = z.infer<typeof ToneSchema>;

export const FewShotSchema = z.object({
  input: z.string().min(1),
  output: z.string().min(1),
});
export type FewShot = z.infer<typeof FewShotSchema>;

export const OccasionConfigSchema = z
  .object({
    id: OccasionIdSchema,
    label: z.string().min(1),
    copy: z.object({
      heroTitle: z.string().min(1),
      heroSubtitle: z.string().min(1),
      recipientLabel: z.string().min(1),
      creatorLabel: z.string().min(1),
      dedicationPlaceholder: z.string().min(1),
      ctaLabel: z.string().min(1),
    }),
    fields: z.object({
      recipientNames: z.object({
        min: z.number().int().min(1),
        max: z.number().int().min(1),
        label: z.string().min(1),
      }),
      creatorName: z.boolean(),
      counterDateLabel: z.string().min(1).optional(),
    }),
    counter: z.object({
      kind: CounterKindSchema,
      label: z.string().min(1),
    }),
    themes: z.array(ThemeIdSchema).min(2),
    defaultTheme: ThemeIdSchema,
    interview: z.array(QuestionSchema).min(1),
    magicDraftQuestions: z.array(QuestionSchema).length(5),
    momentSuggestions: z.array(z.string().min(1)).min(1),
    ai: z.object({
      tones: z.array(ToneSchema).min(1),
      narratorBrief: z.string().min(1),
      examples: z.array(FewShotSchema).min(1),
    }),
    surprise: z.object({
      envelopeCopy: z.string().min(1),
      climaxCopy: z.string().min(1),
    }),
    demoStoryId: z.string().min(1),
  })
  .superRefine((config, ctx) => {
    if (!config.themes.includes(config.defaultTheme)) {
      ctx.addIssue({
        code: "custom",
        path: ["defaultTheme"],
        message: `defaultTheme "${config.defaultTheme}" must be listed in themes`,
      });
    }
    if (config.fields.recipientNames.max < config.fields.recipientNames.min) {
      ctx.addIssue({
        code: "custom",
        path: ["fields", "recipientNames", "max"],
        message: "recipientNames.max must be greater than or equal to min",
      });
    }
    if (new Set(config.themes).size !== config.themes.length) {
      ctx.addIssue({
        code: "custom",
        path: ["themes"],
        message: "themes must not contain duplicate entries",
      });
    }
    if (
      new Set(config.interview.map((q) => q.id)).size !==
      config.interview.length
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["interview"],
        message: "interview question IDs must be unique",
      });
    }
    if (
      new Set(config.magicDraftQuestions.map((q) => q.id)).size !==
      config.magicDraftQuestions.length
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["magicDraftQuestions"],
        message: "magicDraftQuestions IDs must be unique",
      });
    }
    if (
      new Set(config.ai.tones.map((t) => t.id)).size !== config.ai.tones.length
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["ai", "tones"],
        message: "ai.tones IDs must be unique",
      });
    }
  });

export type OccasionConfig = z.infer<typeof OccasionConfigSchema>;
