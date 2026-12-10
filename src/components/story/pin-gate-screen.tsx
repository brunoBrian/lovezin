"use client";

import { KeyRound, Lock, LockOpen } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect } from "react";
import { type PinGateState, verifyStoryPinAction } from "@/actions/pin";
import { ThemeWrapper } from "@/components/story/theme-wrapper";
import type { BackgroundAnimation, ThemeId } from "@/themes";

export interface PinGateScreenProps {
  shortCode: string;
  occasionLabel: string;
  themeId: ThemeId;
  backgroundAnimation?: BackgroundAnimation | null;
}

const INITIAL_PIN_STATE: PinGateState = {
  status: "idle",
  message: "",
};

const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

/**
 * Client PIN gate rendered when a PAID story has `surprisePinHash` and the
 * visitor does not yet hold a valid httpOnly PIN unlock cookie.
 * Intentionally receives ZERO story content so nothing leaks before unlock.
 */
export function PinGateScreen({
  shortCode,
  occasionLabel,
  themeId,
  backgroundAnimation,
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

  const isUnlocked = state.status === "unlocked";
  const isError = state.status === "error";

  return (
    <MotionConfig reducedMotion="user">
      <ThemeWrapper
        themeId={themeId}
        backgroundAnimation={backgroundAnimation}
        className="flex min-h-screen w-full items-center justify-center px-5 py-16"
      >
        <motion.section
          aria-label="Presente protegido por PIN"
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={
            isError
              ? { opacity: 1, y: 0, scale: 1, x: [0, -8, 8, -6, 6, -3, 3, 0] }
              : isUnlocked
                ? { opacity: 0.95, y: -6, scale: 1.02, x: 0 }
                : { opacity: 1, y: 0, scale: 1, x: 0 }
          }
          transition={
            isError
              ? { duration: 0.45, ease: "easeInOut" }
              : { duration: 0.55, ease: EASE_EDITORIAL }
          }
          className="mx-auto flex w-full max-w-md flex-col items-center gap-6 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] px-6 py-10 text-center shadow-md sm:px-10"
        >
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={
              isUnlocked
                ? { scale: [1, 1.18, 1], opacity: 1 }
                : { scale: 1, opacity: 1 }
            }
            transition={{ type: "spring", stiffness: 320, damping: 22 }}
            className="relative flex h-16 w-16 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--accent)] shadow-xs"
          >
            {!isUnlocked ? (
              <motion.span
                aria-hidden="true"
                animate={{ scale: [1, 1.18, 1], opacity: [0.35, 0, 0.35] }}
                transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
                className="pointer-events-none absolute inset-0 rounded-full border-2 border-[var(--accent)]"
              />
            ) : null}
            {isUnlocked ? (
              <LockOpen className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Lock className="h-6 w-6" aria-hidden="true" />
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1, ease: EASE_EDITORIAL }}
            className="flex flex-col items-center gap-2"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
              {occasionLabel}
            </p>
            <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight text-[var(--fg)] sm:text-4xl">
              {isUnlocked
                ? "Presente desbloqueado!"
                : "Este presente é protegido por PIN"}
            </h1>
            <p className="mt-1 max-w-sm text-sm leading-relaxed text-[var(--fg-muted)]">
              {isUnlocked
                ? "Abrindo sua história..."
                : "Digite o código de 4 a 6 dígitos que você recebeu para abrir a história."}
            </p>
          </motion.div>

          <motion.form
            action={dispatch}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.18, ease: EASE_EDITORIAL }}
            className="flex w-full flex-col gap-4 text-left"
          >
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
                aria-describedby={isError ? "story-pin-error" : undefined}
                className="w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-center text-2xl tracking-[0.35em] text-[var(--fg)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
              />
            </div>

            <AnimatePresence mode="wait">
              {isError && state.message ? (
                <motion.p
                  key={state.message}
                  id="story-pin-error"
                  role="alert"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.25 }}
                  className="text-center text-sm font-medium text-red-600"
                >
                  {state.message}
                </motion.p>
              ) : null}
            </AnimatePresence>

            <motion.button
              type="submit"
              disabled={isPending || isUnlocked}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>
                {isUnlocked
                  ? "Abrindo..."
                  : isPending
                    ? "Verificando..."
                    : "Abrir presente"}
              </span>
            </motion.button>
          </motion.form>
        </motion.section>
      </ThemeWrapper>
    </MotionConfig>
  );
}
