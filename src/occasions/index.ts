import { amizadeOccasion } from "./amizade";
import { aniversarioOccasion } from "./aniversario";
import { casalOccasion } from "./casal";
import { maesOccasion } from "./maes";
import { meuPetOccasion } from "./meu-pet";
import { natalOccasion } from "./natal";
import { paisOccasion } from "./pais";
import type { OccasionConfig, OccasionId } from "./schema";

export {
  OCCASION_IDS,
  OccasionIdSchema,
  OccasionConfigSchema,
  CounterKindSchema,
  InterviewFieldSchema,
  QuestionInputTypeSchema,
  QuestionSchema,
  ToneSchema,
  FewShotSchema,
  ThemeIdSchema,
} from "./schema";

export type {
  OccasionId,
  OccasionConfig,
  CounterKind,
  InterviewField,
  QuestionInputType,
  Question,
  Tone,
  FewShot,
} from "./schema";

const OCCASION_REGISTRY: Record<OccasionId, OccasionConfig> = {
  casal: casalOccasion,
  maes: maesOccasion,
  pais: paisOccasion,
  natal: natalOccasion,
  amizade: amizadeOccasion,
  aniversario: aniversarioOccasion,
  "meu-pet": meuPetOccasion,
};

/**
 * Returns the configuration for a registered occasion id, or `null` when unknown.
 */
export function getOccasion(id: string): OccasionConfig | null {
  if (!Object.prototype.hasOwnProperty.call(OCCASION_REGISTRY, id)) {
    return null;
  }
  return OCCASION_REGISTRY[id as OccasionId] ?? null;
}

/**
 * Lists all registered occasion configurations.
 */
export function listOccasions(): OccasionConfig[] {
  return Object.values(OCCASION_REGISTRY).filter(
    (occasion): occasion is OccasionConfig => occasion !== undefined
  );
}
