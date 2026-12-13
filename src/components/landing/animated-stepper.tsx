"use client";

import { Gift, QrCode, Wand2 } from "lucide-react";
import { type ElementType, useRef } from "react";
import {
  type MotionValue,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";

const ICON_MAP: Record<string, ElementType> = {
  Wand2,
  Gift,
  QrCode,
};

interface Step {
  step: string;
  title: string;
  description: string;
  icon: string;
}

interface AnimatedStepperProps {
  steps: readonly Step[];
}

const STEP_COLORS = ["var(--color-brand)", "#C4A265", "var(--color-ink-soft)"] as const;
const STEP_THRESHOLDS = [0.33, 0.66, 1.0] as const;

export function AnimatedStepper({ steps }: AnimatedStepperProps) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end center"],
  });

  // Line progress as a percentage (0-100)
  const linePercent = useTransform(scrollYProgress, [0, 1], [0, 100]);

  if (prefersReducedMotion) {
    return (
      <div ref={ref}>
        {/* Desktop — static */}
        <div className="hidden md:flex items-center justify-between relative">
          {/* Static full line */}
          <div className="absolute top-6 left-6 right-6 h-0.5 bg-[#C4A265]" />

          {steps.map((s, i) => {
            const Icon = ICON_MAP[s.icon] ?? Wand2;
            const color = STEP_COLORS[i] ?? STEP_COLORS[0];
            return (
              <div
                key={s.step}
                className="relative z-10 flex flex-col items-center gap-2"
              >
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-full border-2"
                  style={{ borderColor: color, backgroundColor: "var(--color-cream)" }}
                >
                  <Icon className="h-5 w-5" style={{ color }} aria-hidden="true" />
                </div>
                <span
                  className="text-xs font-semibold tracking-wide"
                  style={{ color }}
                >
                  Passo {s.step}
                </span>
                <span className="text-sm font-semibold text-ink text-center max-w-[10rem]">
                  {s.title}
                </span>
              </div>
            );
          })}
        </div>

        {/* Mobile — static */}
        <div className="md:hidden flex flex-col gap-6 relative pl-8">
          {/* Static full line */}
          <div className="absolute left-[1.4375rem] top-6 bottom-6 w-0.5 bg-[#C4A265]" />

          {steps.map((s, i) => {
            const Icon = ICON_MAP[s.icon] ?? Wand2;
            const color = STEP_COLORS[i] ?? STEP_COLORS[0];
            return (
              <div key={s.step} className="relative flex items-start gap-4">
                <div
                  className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2"
                  style={{ borderColor: color, backgroundColor: "var(--color-cream)" }}
                >
                  <Icon className="h-5 w-5" style={{ color }} aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-1 pt-1">
                  <span
                    className="text-xs font-semibold tracking-wide"
                    style={{ color }}
                  >
                    Passo {s.step}
                  </span>
                  <span className="text-sm font-semibold text-ink">
                    {s.title}
                  </span>
                  <p className="text-sm leading-relaxed text-ink-soft">
                    {s.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div ref={ref}>
      {/* Desktop — animated horizontal */}
      <div className="hidden md:flex items-center justify-between relative">
        {/* Background track */}
        <div className="absolute top-6 left-6 right-6 h-0.5 bg-line" />
        {/* Animated fill */}
        <motion.div
          className="absolute top-6 left-6 h-0.5 origin-left bg-[#C4A265]"
          style={{ width: useTransform(linePercent, (v) => `${v}%`) }}
        />

        {steps.map((s, i) => (
          <DesktopStep
            key={s.step}
            step={s}
            index={i}
            scrollProgress={scrollYProgress}
          />
        ))}
      </div>

      {/* Mobile — animated vertical */}
      <div className="md:hidden flex flex-col gap-6 relative pl-8">
        {/* Background track */}
        <div className="absolute left-[1.4375rem] top-6 bottom-6 w-0.5 bg-line" />
        {/* Animated fill */}
        <motion.div
          className="absolute left-[1.4375rem] top-6 w-0.5 origin-top bg-[#C4A265]"
          style={{ height: useTransform(linePercent, (v) => `${v}%`) }}
        />

        {steps.map((s, i) => (
          <MobileStep
            key={s.step}
            step={s}
            index={i}
            scrollProgress={scrollYProgress}
          />
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

interface StepItemProps {
  step: Step;
  index: number;
  scrollProgress: MotionValue<number>;
}

function DesktopStep({ step, index, scrollProgress }: StepItemProps) {
  const Icon = ICON_MAP[step.icon] ?? Wand2;
  const color = STEP_COLORS[index] ?? STEP_COLORS[0];
  const threshold = STEP_THRESHOLDS[index] ?? 1;

  const isActive = useTransform(scrollProgress, (v) => v >= threshold);
  const borderColor = useTransform(isActive, (active) =>
    active ? color : "var(--color-line)",
  );
  const iconColor = useTransform(isActive, (active) =>
    active ? color : "var(--color-line)",
  );
  const textOpacity = useTransform(isActive, (active) => (active ? 1 : 0.35));

  return (
    <motion.div
      className="relative z-10 flex flex-col items-center gap-2"
      style={{ opacity: textOpacity }}
    >
      <motion.div
        className="flex h-12 w-12 items-center justify-center rounded-full border-2"
        style={{
          borderColor,
          backgroundColor: "var(--color-cream)",
        }}
      >
        <motion.span style={{ color: iconColor }}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </motion.span>
      </motion.div>
      <span className="text-xs font-semibold tracking-wide" style={{ color }}>
        Passo {step.step}
      </span>
      <span className="text-sm font-semibold text-ink text-center max-w-[10rem]">
        {step.title}
      </span>
    </motion.div>
  );
}

function MobileStep({ step, index, scrollProgress }: StepItemProps) {
  const Icon = ICON_MAP[step.icon] ?? Wand2;
  const color = STEP_COLORS[index] ?? STEP_COLORS[0];
  const threshold = STEP_THRESHOLDS[index] ?? 1;

  const isActive = useTransform(scrollProgress, (v) => v >= threshold);
  const borderColor = useTransform(isActive, (active) =>
    active ? color : "var(--color-line)",
  );
  const iconColor = useTransform(isActive, (active) =>
    active ? color : "var(--color-line)",
  );
  const textOpacity = useTransform(isActive, (active) => (active ? 1 : 0.35));

  return (
    <motion.div
      className="relative flex items-start gap-4"
      style={{ opacity: textOpacity }}
    >
      <motion.div
        className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2"
        style={{
          borderColor,
          backgroundColor: "var(--color-cream)",
        }}
      >
        <motion.span style={{ color: iconColor }}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </motion.span>
      </motion.div>
      <div className="flex flex-col gap-1 pt-1">
        <span className="text-xs font-semibold tracking-wide" style={{ color }}>
          Passo {step.step}
        </span>
        <span className="text-sm font-semibold text-ink">
          {step.title}
        </span>
        <p className="text-sm leading-relaxed text-ink-soft">
          {step.description}
        </p>
      </div>
    </motion.div>
  );
}
