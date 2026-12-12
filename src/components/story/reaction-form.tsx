"use client";

import { CheckCircle2, Lock, MessageSquareHeart } from "lucide-react";
import { startTransition, useActionState, useId, useState } from "react";
import {
  submitReactionAction,
  type ReactionFormState,
} from "@/actions/reaction";

export interface ReactionFormProps {
  shortCode: string;
  creatorName?: string | null;
}

const INITIAL_STATE: ReactionFormState = { status: "idle", message: "" };
const MAX_TEXT_LENGTH = 2000;

export function ReactionForm({ shortCode, creatorName }: ReactionFormProps) {
  const textId = useId();
  const consentId = useId();

  const [state, dispatch, isPending] = useActionState<
    ReactionFormState,
    FormData
  >(submitReactionAction, INITIAL_STATE);

  const [open, setOpen] = useState(false);
  const [textValue, setTextValue] = useState("");
  const [lgpdConsent, setLgpdConsent] = useState(false);

  if (state.status === "success") {
    return (
      <section
        aria-label="Reação enviada"
        className="w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] p-6 text-center shadow-sm"
      >
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--accent)]">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 className="mt-3 font-[family-name:var(--font-display)] text-xl font-semibold">
          Reação enviada com carinho
        </h3>
        <p role="status" className="mt-2 text-sm text-[var(--fg-muted)]">
          {state.message}
        </p>
      </section>
    );
  }

  const recipientLabel = creatorName?.trim()
    ? `Responder para ${creatorName.trim()}`
    : "Deixar uma resposta";

  const recipientTarget = creatorName?.trim()
    ? `para ${creatorName.trim()}`
    : "para quem criou esta história";

  const isSubmitDisabled = isPending;

  if (!open) {
    return (
      <div className="flex w-full justify-center">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-6 py-3 text-sm font-semibold shadow-sm transition hover:opacity-85"
        >
          <MessageSquareHeart className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          {recipientLabel}
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="Enviar reação privada"
      className="w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] p-6 text-left shadow-sm sm:p-8"
    >
      <form action={dispatch} className="flex flex-col gap-4">
        <input type="hidden" name="shortCode" value={shortCode} />
        <input type="hidden" name="kind" value="TEXT" />

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={textId}
            className="text-xs font-semibold text-[var(--fg-muted)]"
          >
            Sua mensagem {recipientTarget}
          </label>
          <textarea
            id={textId}
            name="text"
            rows={4}
            maxLength={MAX_TEXT_LENGTH}
            required
            disabled={isPending}
            value={textValue}
            onChange={(e) => setTextValue(e.target.value)}
            placeholder="Escreva o que você sentiu ao abrir este presente..."
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm leading-relaxed focus:border-[var(--accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/25 disabled:opacity-60"
          />
          <p className="text-right text-[11px] text-[var(--fg-muted)]">
            {textValue.length}/{MAX_TEXT_LENGTH}
          </p>
        </div>

        <label
          htmlFor={consentId}
          className="flex items-start gap-2 text-xs leading-relaxed text-[var(--fg-muted)]"
        >
          <input
            id={consentId}
            type="checkbox"
            name="lgpdConsent"
            value="true"
            required
            aria-required="true"
            disabled={isPending}
            checked={lgpdConsent}
            onChange={(e) => setLgpdConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--border)] accent-[var(--accent)]"
          />
          Aceito que esta mensagem privada seja enviada ao criador (LGPD).
        </label>

        {state.status === "error" ? (
          <p role="alert" className="text-xs font-medium text-red-600">
            {state.message}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-xs font-medium text-[var(--fg-muted)] transition hover:opacity-70"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isSubmitDisabled}
            className="inline-flex items-center justify-center rounded-full bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending ? "Enviando..." : "Enviar"}
          </button>
        </div>
      </form>
    </section>
  );
}
