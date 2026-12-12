export type CreatorStepId =
  | "para-quem"
  | "momentos"
  | "aparencia"
  | "revisao";

export const STEPS: { id: CreatorStepId; label: string }[] = [
  { id: "para-quem", label: "Para quem" },
  { id: "momentos", label: "Momentos" },
  { id: "aparencia", label: "Aparência" },
  { id: "revisao", label: "Revisão" },
];

export type MomentosSubStep = "linha-do-tempo" | "galeria" | "carta";

export const MOMENTOS_SUB_STEPS: readonly MomentosSubStep[] = [
  "linha-do-tempo",
  "galeria",
  "carta",
];

export type StepStatus = "current" | "pending" | "done" | "unvisited";

export interface StepStatusInput {
  current: CreatorStepId;
  visited: ReadonlySet<CreatorStepId>;
  mode: "create" | "edit";
  recipientNamesOk: boolean;
  dedicationOk: boolean;
  counterDateOk: boolean; // true quando a ocasião não exige data
  momentCount: number;
  paid: boolean;
}

export function getStepStatuses(
  input: StepStatusInput,
): Record<CreatorStepId, StepStatus> {
  const ids = STEPS.map((s) => s.id);
  const isEdit = input.mode === "edit";
  const isVisited = (id: CreatorStepId) => isEdit || input.visited.has(id);
  const laterVisited = (idx: number) =>
    ids.slice(idx + 1).some((id) => isVisited(id));

  const result = {} as Record<CreatorStepId, StepStatus>;
  ids.forEach((id, idx) => {
    if (id === input.current) {
      result[id] = "current";
      return;
    }
    const touched = isVisited(id) || laterVisited(idx);
    let pending = false;
    let done = false;
    if (id === "para-quem") {
      pending =
        !input.recipientNamesOk || !input.dedicationOk || !input.counterDateOk;
      done = !pending;
    } else if (id === "momentos") {
      pending = input.momentCount === 0;
      done = input.momentCount >= 1;
    } else if (id === "aparencia") {
      done = isVisited(id);
    } else if (id === "revisao") {
      done = input.paid;
    }
    if (touched && pending) result[id] = "pending";
    else if (touched && done) result[id] = "done";
    else result[id] = "unvisited";
  });
  return result;
}

export function getStepLabel(
  id: CreatorStepId,
  mode: "create" | "edit",
  paid: boolean,
): string {
  void mode;
  switch (id) {
    case "para-quem":
      return "Para quem";
    case "momentos":
      return "Momentos";
    case "aparencia":
      return "Aparência";
    case "revisao":
      return paid ? "Revisar" : "Revisar e pagar";
  }
}
