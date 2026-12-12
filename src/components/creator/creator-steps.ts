export type CreatorStepId =
  | "plano"
  | "para-quem"
  | "momentos"
  | "aparencia"
  | "revisao";

export const STEPS: { id: CreatorStepId; label: string }[] = [
  { id: "plano", label: "Plano" },
  { id: "para-quem", label: "Para quem" },
  { id: "momentos", label: "Momentos" },
  { id: "aparencia", label: "Aparência" },
  { id: "revisao", label: "Revisão" },
];
