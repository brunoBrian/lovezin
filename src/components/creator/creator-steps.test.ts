import { describe, expect, it } from "vitest";
import {
  getStepLabel,
  getStepStatuses,
  type CreatorStepId,
  type StepStatusInput,
} from "./creator-steps";

function input(over: Partial<StepStatusInput>): StepStatusInput {
  return {
    current: "para-quem",
    visited: new Set<CreatorStepId>(["para-quem"]),
    mode: "create",
    recipientNamesOk: true,
    dedicationOk: true,
    counterDateOk: true,
    momentCount: 0,
    paid: false,
    ...over,
  };
}

describe("getStepStatuses", () => {
  it("etapa atual vence pendência", () => {
    const s = getStepStatuses(input({ current: "para-quem", dedicationOk: false }));
    expect(s["para-quem"]).toBe("current");
  });

  it("galeria vazia não gera pendência", () => {
    const s = getStepStatuses(
      input({
        momentCount: 2,
        visited: new Set<CreatorStepId>(["para-quem", "momentos"]),
        current: "aparencia",
      }),
    );
    expect(s.momentos).toBe("done");
  });

  it("sem momentos vira pendência após avançar", () => {
    const s = getStepStatuses(
      input({
        momentCount: 0,
        visited: new Set<CreatorStepId>(["momentos", "aparencia"]),
        current: "aparencia",
      }),
    );
    expect(s.momentos).toBe("pending");
  });

  it("não visitada sem dados", () => {
    const s = getStepStatuses(input({}));
    expect(s.aparencia).toBe("unvisited");
    expect(s.revisao).toBe("unvisited");
  });

  it("modo edição considera tudo visitado", () => {
    const s = getStepStatuses(
      input({ mode: "edit", paid: true, momentCount: 1, current: "momentos" }),
    );
    expect(s["para-quem"]).toBe("done");
    expect(s.aparencia).toBe("done");
    expect(s.revisao).toBe("done");
  });

  it("pendência em para-quem após avançar", () => {
    const s = getStepStatuses(
      input({
        counterDateOk: false,
        visited: new Set<CreatorStepId>(["para-quem", "momentos"]),
        current: "momentos",
      }),
    );
    expect(s["para-quem"]).toBe("pending");
  });
});

describe("getStepLabel", () => {
  it("rótulo da última etapa", () => {
    expect(getStepLabel("revisao", "create", false)).toBe("Revisar e pagar");
    expect(getStepLabel("revisao", "edit", true)).toBe("Revisar");
  });
});
