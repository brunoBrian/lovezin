"use client";

import { KeyRound, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect } from "react";
import { type PinGateState, verifyStoryPinAction } from "@/actions/pin";
import { ThemeWrapper } from "@/components/story/theme-wrapper";
import type { ThemeId } from "@/themes";

export interface PinGateScreenProps {
  shortCode: string;
  occasionLabel: string;
  themeId: ThemeId;
}

const INITIAL_PIN_STATE: PinGateState = {
  status: "idle",
  message: "",
};

/**
 * Client PIN gate rendered when a PAID story has `surprisePinHash` and the
 * visitor does not yet hold a valid httpOnly PIN unlock cookie.
 * Intentionally receives ZERO story content so nothing leaks before unlock.
 */
export function PinGateScreen({
  shortCode,
  occasionLabel,
  themeId,
}: PinGateScreenProps) {
  const router = useRouter();
  const [state, dispatch, isPending] = useActionState(
    verifyStoryPinAction,
    INITIAL_PIN_STATE
  );

  useEffect(() => {
    if (state.status === "unlocked") {
      startTransition(() => {
        router.refresh();
      });
    }
  }, [state.status, router]);

  return (
    <ThemeWrapper
      themeId={themeId}
      className="flex min-h-screen w-full items-center justify-center px-5 py-16"
    >
      <section
        aria-label="Presente protegido por PIN"
        className="mx-auto flex w-full max-w-md flex-col items-center gap-6 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] px-6 py-10 text-center shadow-sm sm:px-10"
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--accent)]">
          <Lock className="h-6 w-6" aria-hidden="true" />
        </div>

        <div className="flex flex-col items-center gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
            {occasionLabel}
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight text-[var(--fg)] sm:text-4xl">
            Este presente é protegido por PIN
          </h1>
          <p className="mt-1 max-w-sm text-sm leading-relaxed text-[var(--fg-muted)]">
            Digite o código de 4 a 6 dígitos que você recebeu para abrir a
            história.
          </p>
        </div>

        <form action={dispatch} className="flex w-full flex-col gap-4 text-left">
          <input type="hidden" name="shortCode" value={shortCode} />

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="story-pin-input"
              className="text-xs font-medium uppercase tracking-wider text-[var(--fg-muted)]"
            >
              PIN de acesso
            </label>
            <input
              id="story-pin-input"
              name="pin"
              type="password"
              inputMode="numeric"
              pattern="[0-9]{4,6}"
              minLength={4}
              maxLength={6}
              autoComplete="one-time-code"
              required
              placeholder="••••"
              aria-describedby={
                state.status === "error" ? "story-pin-error" : undefined
              }
              className="w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-center text-2xl tracking-[0.35em] text-[var(--fg)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
            />
          </div>

          {state.status === "error" && state.message ? (
            <p
              id="story-pin-error"
              role="alert"
              className="text-center text-sm font-medium text-red-600"
            >
              {state.message}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>{isPending ? "Verificando..." : "Abrir presente"}</span>
          </button>
        </form>
      </section>
    </ThemeWrapper>
  );
}
