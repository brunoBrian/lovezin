# Landing Page Animations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Framer Motion animations to the existing landing page — parallax hero, polaroid occasion cards, scroll-driven stepper, glow pricing card, and scroll-reveal throughout.

**Architecture:** Each animation is a thin client component wrapper. The page structure and content stay server-rendered. Five new components in `src/components/landing/`, each `"use client"`, composed into the existing `page.tsx` and section components.

**Tech Stack:** Framer Motion (`motion` package, imported from `motion/react`), React 19, Next.js 16, Tailwind CSS.

---

### Task 1: Install Framer Motion

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install the motion package**

```bash
pnpm add motion
```

- [ ] **Step 2: Verify import works**

```bash
pnpm exec node -e "require('motion/react')" 2>&1 || echo "CJS check skipped — ESM-only is fine"
```

- [ ] **Step 3: Commit**

```bash
git add package.json pnpm-lock.yaml
git commit -m "chore: add motion (Framer Motion) dependency"
```

---

### Task 2: ScrollReveal — generic scroll-triggered fade-in

**Files:**
- Create: `src/components/landing/scroll-reveal.tsx`

- [ ] **Step 1: Create the ScrollReveal component**

```tsx
// src/components/landing/scroll-reveal.tsx
"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

interface ScrollRevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
}

export function ScrollReveal({
  children,
  delay = 0,
  className,
}: ScrollRevealProps) {
  const shouldReduce = useReducedMotion();

  if (shouldReduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.5, delay, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
```

- [ ] **Step 2: Verify it builds**

```bash
pnpm build 2>&1 | tail -5
```

Expected: build succeeds.

- [ ] **Step 3: Commit**

```bash
git add src/components/landing/scroll-reveal.tsx
git commit -m "feat(landing): add ScrollReveal component for scroll-triggered fade-in"
```

---

### Task 3: FloatingPhotos — parallax hero photos

**Files:**
- Create: `src/components/landing/floating-photos.tsx`

- [ ] **Step 1: Create the FloatingPhotos component**

```tsx
// src/components/landing/floating-photos.tsx
"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";

interface FloatingPhoto {
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
  width: string;
  height: string;
  rotate: number;
  speed: number;
  opacity: number;
}

const PHOTOS: FloatingPhoto[] = [
  { top: "10%", left: "5%", width: "90px", height: "65px", rotate: -8, speed: -60, opacity: 0.85 },
  { top: "12%", right: "6%", width: "75px", height: "95px", rotate: 5, speed: -30, opacity: 0.8 },
  { bottom: "15%", left: "8%", width: "70px", height: "70px", rotate: 3, speed: -45, opacity: 0.7 },
  { bottom: "10%", right: "10%", width: "60px", height: "45px", rotate: -4, speed: -20, opacity: 0.65 },
  { top: "40%", right: "3%", width: "50px", height: "38px", rotate: 6, speed: -50, opacity: 0.6 },
];

function Photo({ photo, index }: { photo: FloatingPhoto; index: number }) {
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 500], [0, photo.speed]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: photo.opacity, scale: 1 }}
      transition={{ duration: 0.6, delay: 0.1 * index, ease: "easeOut" }}
      style={{
        position: "absolute",
        top: photo.top,
        bottom: photo.bottom,
        left: photo.left,
        right: photo.right,
        width: photo.width,
        height: photo.height,
        y,
      }}
      className="rounded-lg bg-white shadow-[0_4px_20px_rgba(139,38,53,0.12)]"
    >
      <div
        className="h-full w-full rounded-md bg-gradient-to-br from-[#E5D9C8] to-[#FAF6F0]"
        style={{ transform: `rotate(${photo.rotate}deg)` }}
      />
    </motion.div>
  );
}

export function FloatingPhotos() {
  const shouldReduce = useReducedMotion();

  if (shouldReduce) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {PHOTOS.map((photo, i) => (
        <Photo key={i} photo={photo} index={i} />
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Verify it builds**

```bash
pnpm build 2>&1 | tail -5
```

- [ ] **Step 3: Commit**

```bash
git add src/components/landing/floating-photos.tsx
git commit -m "feat(landing): add FloatingPhotos component with parallax"
```

---

### Task 4: PolaroidCard — occasion card with polaroid visual

**Files:**
- Create: `src/components/landing/polaroid-card.tsx`

- [ ] **Step 1: Create the PolaroidCard component**

```tsx
// src/components/landing/polaroid-card.tsx
"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

interface PolaroidCardProps {
  rotation: number;
  accentColor: string;
  bgColor: string;
  label: string;
  delay?: number;
  children: ReactNode;
}

export function PolaroidCardContainer({
  children,
}: {
  children: ReactNode;
}) {
  const shouldReduce = useReducedMotion();

  if (shouldReduce) {
    return (
      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {children}
      </ul>
    );
  }

  return (
    <motion.ul
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-50px" }}
      variants={{ show: { transition: { staggerChildren: 0.1 } } }}
      className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
    >
      {children}
    </motion.ul>
  );
}

export function PolaroidCard({
  rotation,
  accentColor,
  bgColor,
  label,
  delay = 0,
  children,
}: PolaroidCardProps) {
  const shouldReduce = useReducedMotion();

  const polaroid = (
    <div
      className="mx-auto mb-3 w-fit rounded bg-white p-1.5 shadow-[0_2px_8px_rgba(0,0,0,0.08)] transition-transform duration-300 ease-out group-hover:rotate-0 group-hover:scale-[1.02] group-hover:shadow-md"
      style={{
        border: "1px solid #E5D9C8",
        transform: shouldReduce ? undefined : `rotate(${rotation}deg)`,
      }}
    >
      <div
        className="h-16 w-24 rounded-sm sm:h-20 sm:w-28"
        style={{
          background: `linear-gradient(135deg, ${accentColor}, ${bgColor})`,
        }}
      />
      <p className="mt-1 text-center text-[10px] italic text-[#5C4D42]">
        {label}
      </p>
    </div>
  );

  if (shouldReduce) {
    return (
      <li className="group flex">
        <article className="flex w-full flex-col justify-between rounded-2xl border border-[#E5D9C8] bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-[#8B2635]/40 hover:shadow-md">
          {polaroid}
          {children}
        </article>
      </li>
    );
  }

  return (
    <motion.li
      className="group flex"
      variants={{
        hidden: { opacity: 0, y: 20 },
        show: { opacity: 1, y: 0, transition: { duration: 0.5, delay } },
      }}
    >
      <article className="flex w-full flex-col justify-between rounded-2xl border border-[#E5D9C8] bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-[#8B2635]/40 hover:shadow-md">
        {polaroid}
        {children}
      </article>
    </motion.li>
  );
}
```

- [ ] **Step 2: Verify it builds**

```bash
pnpm build 2>&1 | tail -5
```

- [ ] **Step 3: Commit**

```bash
git add src/components/landing/polaroid-card.tsx
git commit -m "feat(landing): add PolaroidCard component with hover animation"
```

---

### Task 5: AnimatedStepper — scroll-driven progress stepper

**Files:**
- Create: `src/components/landing/animated-stepper.tsx`

- [ ] **Step 1: Create the AnimatedStepper component**

```tsx
// src/components/landing/animated-stepper.tsx
"use client";

import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { useRef } from "react";
import type { ElementType, ReactNode } from "react";

interface Step {
  step: string;
  title: string;
  description: string;
  icon: ElementType;
}

interface AnimatedStepperProps {
  steps: readonly Step[];
}

const STEP_COLORS = ["#8B2635", "#C4A265", "#5C4D42"] as const;

function StepCircle({
  step,
  color,
  progress,
  threshold,
  icon: Icon,
}: {
  step: string;
  color: string;
  progress: ReturnType<typeof useTransform<number, number>>;
  threshold: number;
  icon: ElementType;
}) {
  const opacity = useTransform(progress, [threshold - 0.15, threshold], [0.3, 1]);
  const scale = useTransform(progress, [threshold - 0.15, threshold], [0.85, 1]);
  const bgOpacity = useTransform(progress, [threshold - 0.15, threshold], [0, 1]);

  return (
    <motion.div
      className="flex flex-1 flex-col items-center gap-2 text-center md:gap-3"
      style={{ opacity, scale }}
    >
      <div className="relative">
        <motion.div
          className="flex h-11 w-11 items-center justify-center rounded-full text-white"
          style={{
            backgroundColor: color,
            opacity: bgOpacity,
            boxShadow: `0 0 0 3px #FAF6F0, 0 0 0 5px ${color}`,
          }}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </motion.div>
        <motion.div
          className="absolute inset-0 flex items-center justify-center rounded-full border-2 border-dashed border-[#E5D9C8]"
          style={{
            opacity: useTransform(bgOpacity, (v) => 1 - v),
          }}
        >
          <Icon className="h-5 w-5 text-[#5C4D42]" aria-hidden="true" />
        </motion.div>
      </div>
      <div>
        <span className="text-xs font-semibold tracking-wide text-[#5C4D42]">
          Passo {step}
        </span>
        <h3 className="mt-1 text-base font-semibold text-[#231B15] sm:text-lg">
          {step === "1" ? "Entrevista guiada + Rascunho mágico" : step === "2" ? "Modo Surpresa e toque pessoal" : "QR Code A6 pronto + Edição pós-compra"}
        </h3>
      </div>
    </motion.div>
  );
}

function DesktopStepper({ steps, shouldReduce }: AnimatedStepperProps & { shouldReduce: boolean | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end center"],
  });
  const lineWidth = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  return (
    <div ref={ref} className="relative hidden md:flex">
      {/* Background line */}
      <div className="absolute left-[16%] right-[16%] top-[22px] h-[3px] rounded-full bg-[#E5D9C8]">
        {!shouldReduce && (
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-[#8B2635] to-[#C4A265]"
            style={{ width: lineWidth }}
          />
        )}
        {shouldReduce && (
          <div className="h-full w-full rounded-full bg-gradient-to-r from-[#8B2635] to-[#C4A265]" />
        )}
      </div>

      {steps.map((s, i) => (
        <StepCircle
          key={s.step}
          step={s.step}
          color={STEP_COLORS[i] ?? STEP_COLORS[0]}
          progress={scrollYProgress}
          threshold={(i + 1) / steps.length}
          icon={s.icon}
        />
      ))}
    </div>
  );
}

function MobileStepper({ steps, shouldReduce }: AnimatedStepperProps & { shouldReduce: boolean | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end center"],
  });
  const lineHeight = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  return (
    <div ref={ref} className="relative flex flex-col gap-8 pl-14 md:hidden">
      {/* Vertical line */}
      <div className="absolute bottom-0 left-[22px] top-0 w-[3px] rounded-full bg-[#E5D9C8]">
        {!shouldReduce && (
          <motion.div
            className="w-full rounded-full bg-gradient-to-b from-[#8B2635] to-[#C4A265]"
            style={{ height: lineHeight }}
          />
        )}
        {shouldReduce && (
          <div className="h-full w-full rounded-full bg-gradient-to-b from-[#8B2635] to-[#C4A265]" />
        )}
      </div>

      {steps.map((s, i) => {
        const Icon = s.icon;
        const color = STEP_COLORS[i] ?? STEP_COLORS[0];
        return (
          <motion.div
            key={s.step}
            className="relative"
            initial={shouldReduce ? undefined : { opacity: 0, x: -10 }}
            whileInView={shouldReduce ? undefined : { opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: i * 0.15 }}
          >
            <div
              className="absolute -left-14 flex h-11 w-11 items-center justify-center rounded-full text-white"
              style={{ backgroundColor: color, boxShadow: `0 0 0 3px #FAF6F0, 0 0 0 5px ${color}` }}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-xs font-semibold tracking-wide text-[#5C4D42]">
              Passo {s.step}
            </span>
            <h3 className="mt-1 text-lg font-semibold text-[#231B15]">{s.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-[#5C4D42]">{s.description}</p>
          </motion.div>
        );
      })}
    </div>
  );
}

export function AnimatedStepper({ steps }: AnimatedStepperProps) {
  const shouldReduce = useReducedMotion();

  return (
    <>
      <DesktopStepper steps={steps} shouldReduce={shouldReduce} />
      <MobileStepper steps={steps} shouldReduce={shouldReduce} />
    </>
  );
}
```

- [ ] **Step 2: Verify it builds**

```bash
pnpm build 2>&1 | tail -5
```

- [ ] **Step 3: Commit**

```bash
git add src/components/landing/animated-stepper.tsx
git commit -m "feat(landing): add AnimatedStepper with scroll-driven progress line"
```

---

### Task 6: GlowCard — pricing card with glow pulse

**Files:**
- Create: `src/components/landing/glow-card.tsx`

- [ ] **Step 1: Create the GlowCard component**

```tsx
// src/components/landing/glow-card.tsx
"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

interface GlowCardProps {
  children: ReactNode;
  className?: string;
}

export function GlowCard({ children, className }: GlowCardProps) {
  const shouldReduce = useReducedMotion();

  if (shouldReduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, boxShadow: "0 0 0px rgba(139,38,53,0)" }}
      whileInView={{
        opacity: 1,
        y: 0,
        boxShadow: [
          "0 0 0px rgba(139,38,53,0)",
          "0 0 30px rgba(139,38,53,0.25)",
          "0 0 20px rgba(139,38,53,0.15)",
          "0 0 30px rgba(139,38,53,0.25)",
          "0 0 20px rgba(139,38,53,0.15)",
        ],
      }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 2, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
```

- [ ] **Step 2: Verify it builds**

```bash
pnpm build 2>&1 | tail -5
```

- [ ] **Step 3: Commit**

```bash
git add src/components/landing/glow-card.tsx
git commit -m "feat(landing): add GlowCard component with pulse glow animation"
```

---

### Task 7: Integrate animations into page.tsx (hero + occasions + stepper)

**Files:**
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Update page.tsx with all animation components**

Replace the entire content of `src/app/page.tsx` with:

```tsx
import {
  ArrowRight,
  Gift,
  HeartHandshake,
  QrCode,
  Sparkles,
  Wand2,
} from "lucide-react";
import Link from "next/link";
import { AnimatedStepper } from "@/components/landing/animated-stepper";
import { FaqSection } from "@/components/landing/faq-section";
import { FloatingPhotos } from "@/components/landing/floating-photos";
import {
  LandingViewTracker,
  OccasionCardLink,
} from "@/components/landing/landing-tracker";
import {
  PolaroidCard,
  PolaroidCardContainer,
} from "@/components/landing/polaroid-card";
import { PricingSection } from "@/components/landing/pricing-section";
import { ScrollReveal } from "@/components/landing/scroll-reveal";
import { listOccasions } from "@/occasions";
import { getTheme } from "@/themes";

const HOW_IT_WORKS_STEPS = [
  {
    step: "1",
    title: "Entrevista guiada + Rascunho mágico",
    description:
      "Responda poucas perguntas sobre quem você ama — ou conte por áudio — e nossa IA organiza sua história com emoção, pronta para você editar cada palavra.",
    icon: Wand2,
  },
  {
    step: "2",
    title: "Modo Surpresa e toque pessoal",
    description:
      "Adicione fotos, trilha sonora, cartas lacradas, proteção por PIN e agende a abertura para o instante exato da surpresa.",
    icon: Gift,
  },
  {
    step: "3",
    title: "QR Code A6 pronto + Edição pós-compra",
    description:
      "Assim que o Pix confirma, você recebe o link permanente e o cartão com QR Code A6 para imprimir, além de poder editar sua história depois.",
    icon: QrCode,
  },
] as const;

const POLAROID_ROTATIONS = [-2, 1.5, -1, 2, -1.5, 1] as const;

export default function HomePage() {
  const occasions = listOccasions();

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#231B15]">
      <LandingViewTracker />

      <header className="border-b border-[#E5D9C8] bg-white/80 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-[#231B15]"
          >
            <HeartHandshake
              className="h-5 w-5 text-[#8B2635]"
              aria-hidden="true"
            />
            <span>Recordarme</span>
          </Link>

          <nav
            aria-label="Navegação principal"
            className="flex flex-wrap items-center gap-3 sm:gap-5"
          >
            <a
              href="#como-funciona"
              className="hidden text-xs font-medium text-[#5C4D42] transition hover:text-[#231B15] sm:inline"
            >
              Como funciona
            </a>
            <a
              href="#planos"
              className="hidden text-xs font-medium text-[#5C4D42] transition hover:text-[#231B15] sm:inline"
            >
              Planos
            </a>
            <a
              href="#faq"
              className="hidden text-xs font-medium text-[#5C4D42] transition hover:text-[#231B15] sm:inline"
            >
              Dúvidas
            </a>
            <Link
              href="/editar"
              className="rounded-lg border border-[#E5D9C8] bg-white px-3.5 py-2 text-xs font-medium text-[#5C4D42] transition hover:border-[#8B2635]/40 hover:text-[#231B15] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
            >
              Já criou um presente? Editar minha história
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-16 px-4 py-12 sm:gap-20 sm:px-6 sm:py-16 lg:px-8">
        {/* Hero */}
        <section className="relative mx-auto flex max-w-3xl flex-col items-center text-center">
          <FloatingPhotos />

          <p className="relative z-10 inline-flex items-center gap-1.5 rounded-full border border-[#E5D9C8] bg-white px-3 py-1 text-xs font-medium text-[#8B2635]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Presente digital personalizado em minutos
          </p>
          <h1 className="relative z-10 mt-4 text-3xl font-bold tracking-tight text-[#231B15] sm:text-5xl">
            Transforme suas lembranças em uma história emocionante de presente
          </h1>
          <p className="relative z-10 mt-4 text-base leading-relaxed text-[#5C4D42] sm:text-lg">
            Reúna fotos, linha do tempo, música e uma carta especial em uma
            página exclusiva com QR Code para surpreender quem você ama — sem
            precisar saber escrever bem.
          </p>
          <div className="relative z-10 mt-7 flex flex-wrap items-center justify-center gap-3">
            <a
              href="#ocasioes"
              className="inline-flex items-center gap-2 rounded-xl bg-[#8B2635] px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#731E2B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
            >
              <span>Escolher ocasião e criar grátis</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <a
              href="#planos"
              className="inline-flex items-center rounded-xl border border-[#E5D9C8] bg-white px-5 py-3 text-sm font-semibold text-[#231B15] transition hover:border-[#8B2635]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
            >
              Ver planos a partir de R$ 19,90
            </a>
          </div>
        </section>

        {/* Occasions */}
        <section
          id="ocasioes"
          aria-labelledby="occasions-heading"
          className="flex flex-col gap-6"
        >
          <ScrollReveal>
            <div className="flex flex-col gap-1 text-center sm:text-left">
              <h2
                id="occasions-heading"
                className="text-2xl font-bold tracking-tight text-[#231B15] sm:text-3xl"
              >
                Para qual ocasião você quer criar hoje?
              </h2>
              <p className="text-sm text-[#5C4D42] sm:text-base">
                Escolha o formato ideal ou veja um exemplo real antes de começar.
              </p>
            </div>
          </ScrollReveal>

          <PolaroidCardContainer>
            {occasions.map((occasion, index) => {
              const defaultTheme = getTheme(occasion.defaultTheme);
              const accentColor = defaultTheme.cssVars["--accent"];
              const bgColor = defaultTheme.cssVars["--bg"];
              const rotation =
                POLAROID_ROTATIONS[index % POLAROID_ROTATIONS.length]!;

              return (
                <PolaroidCard
                  key={occasion.id}
                  rotation={rotation}
                  accentColor={accentColor}
                  bgColor={bgColor}
                  label={occasion.copy.heroTitle.slice(0, 30)}
                >
                  <div>
                    <h3 className="text-xl font-semibold text-[#231B15]">
                      <OccasionCardLink
                        href={`/criar/${occasion.id}`}
                        occasionId={occasion.id}
                        className="transition hover:text-[#8B2635] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
                      >
                        {occasion.label}
                      </OccasionCardLink>
                    </h3>

                    <p className="mt-2 text-sm font-medium leading-snug text-[#231B15]/90">
                      {occasion.copy.heroTitle}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-[#5C4D42]">
                      {occasion.copy.heroSubtitle}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0E8DC] pt-4">
                    <OccasionCardLink
                      href={`/criar/${occasion.id}`}
                      occasionId={occasion.id}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8B2635] transition hover:gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
                    >
                      <span>{occasion.copy.ctaLabel}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </OccasionCardLink>

                    <Link
                      href={`/exemplo/${occasion.id}`}
                      aria-label={`Ver exemplo de ${occasion.label}`}
                      className="rounded-lg border border-[#E5D9C8] bg-[#FAF6F0] px-3 py-1.5 text-xs font-medium text-[#5C4D42] transition hover:border-[#8B2635]/40 hover:text-[#231B15] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
                    >
                      Ver exemplo
                    </Link>
                  </div>
                </PolaroidCard>
              );
            })}
          </PolaroidCardContainer>
        </section>

        {/* How it works */}
        <section
          id="como-funciona"
          aria-labelledby="how-it-works-heading"
          className="flex flex-col gap-6"
        >
          <ScrollReveal>
            <div className="flex flex-col gap-2 text-center">
              <h2
                id="how-it-works-heading"
                className="text-2xl font-bold tracking-tight text-[#231B15] sm:text-3xl"
              >
                Como funciona
              </h2>
              <p className="mx-auto max-w-2xl text-sm text-[#5C4D42] sm:text-base">
                Do rascunho à entrega emocionante em três passos simples.
              </p>
            </div>
          </ScrollReveal>

          <AnimatedStepper steps={HOW_IT_WORKS_STEPS} />

          {/* Step descriptions below stepper on desktop */}
          <div className="hidden gap-6 md:grid md:grid-cols-3">
            {HOW_IT_WORKS_STEPS.map((item, i) => (
              <ScrollReveal key={item.step} delay={i * 0.1}>
                <p className="text-center text-sm leading-relaxed text-[#5C4D42]">
                  {item.description}
                </p>
              </ScrollReveal>
            ))}
          </div>
        </section>

        <PricingSection />

        <FaqSection />
      </main>

      <footer className="border-t border-[#E5D9C8] bg-white/80">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-[#5C4D42] sm:flex-row sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} Recordarme. Todos os direitos reservados.</p>
          <div className="flex flex-wrap items-center gap-5">
            <Link
              href="/editar"
              className="font-medium hover:text-[#231B15] hover:underline"
            >
              Editar minha história
            </Link>
            <Link
              href="/termos"
              className="font-medium hover:text-[#231B15] hover:underline"
            >
              Termos de Uso
            </Link>
            <Link
              href="/privacidade"
              className="font-medium hover:text-[#231B15] hover:underline"
            >
              Política de Privacidade
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
```

Key changes from original:
- Added `relative` to hero section for `FloatingPhotos` positioning
- Added `z-10` to hero content elements
- Hero background gradient applied via parent (the section already has `bg-[#FAF6F0]`, the gradient comes from `FloatingPhotos` background or we add it to the section)
- Replaced `<ul>` with `PolaroidCardContainer` and each `<li>` card with `PolaroidCard`
- Replaced `<ol>` grid with `AnimatedStepper` + separate description grid for desktop
- Section headings wrapped in `ScrollReveal`
- Removed the old dot/theme label from occasion cards (replaced by polaroid)

- [ ] **Step 2: Add hero gradient background**

The hero section needs the gradient background. Update the hero section's className in page.tsx:

Change:
```
<section className="relative mx-auto flex max-w-3xl flex-col items-center text-center">
```
To:
```
<section className="relative mx-auto flex max-w-3xl flex-col items-center rounded-3xl bg-gradient-to-br from-[#FAF6F0] via-[#F0E8DC] to-[#E5D9C8] px-6 py-16 text-center sm:px-12">
```

- [ ] **Step 3: Verify it builds and renders**

```bash
pnpm build 2>&1 | tail -10
```

Expected: build succeeds with no errors.

- [ ] **Step 4: Commit**

```bash
git add src/app/page.tsx
git commit -m "feat(landing): integrate animations into hero, occasions, and stepper sections"
```

---

### Task 8: Integrate animations into PricingSection

**Files:**
- Modify: `src/components/landing/pricing-section.tsx`

- [ ] **Step 1: Update pricing-section.tsx with ScrollReveal and GlowCard**

Replace the entire content of `src/components/landing/pricing-section.tsx` with:

```tsx
import { Check, Sparkles } from "lucide-react";
import Link from "next/link";
import { GlowCard } from "@/components/landing/glow-card";
import { ScrollReveal } from "@/components/landing/scroll-reveal";
import { PLAN_ORDER, PLANS, type PlanDefinition } from "@/lib/plans";

function formatPriceCents(cents: number): string {
  return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
}

function getPlanFeatures(plan: PlanDefinition): string[] {
  const features: string[] = [
    plan.maxMoments === null
      ? "Momentos ilimitados na linha do tempo"
      : `Até ${plan.maxMoments} momentos na linha do tempo`,
    `Até ${plan.maxPhotos} fotos`,
    plan.maxThemes === null
      ? "Todos os temas exclusivos da ocasião"
      : `${plan.maxThemes} temas selecionados da ocasião`,
  ];

  if (plan.aiAccess === "free_trial_only") {
    features.push("1 teste grátis com IA para experimentar");
  } else {
    features.push(
      `${plan.aiRewritesLimit} melhorias com IA e ${plan.aiMagicDraftsLimit} rascunhos mágicos`
    );
  }

  if (plan.allowMusic) {
    features.push("Música de fundo integrada");
  }

  if (plan.allowSurpriseMode) {
    features.push("Modo Surpresa antes de revelar");
  }

  features.push(
    plan.editWindowDays === null
      ? "Edição pós-compra liberada para sempre"
      : `Edição pós-compra por ${plan.editWindowDays} dias`
  );

  if (plan.allowTellByAudio) {
    features.push("Conte por áudio com transcrição e IA");
  }

  if (plan.allowAudioOrVideoMoments) {
    features.push("Momentos em áudio e vídeo");
  }

  if (plan.allowSealedMoments) {
    features.push("Cartas lacradas para abrir em datas futuras");
  }

  if (plan.allowReaction) {
    features.push("Reação e recado de quem recebeu");
  }

  return features;
}

export function PricingSection() {
  return (
    <section
      id="planos"
      aria-labelledby="pricing-heading"
      className="flex flex-col gap-6"
    >
      <ScrollReveal>
        <div className="flex flex-col gap-2 text-center">
          <h2
            id="pricing-heading"
            className="text-2xl font-bold tracking-tight text-[#231B15] sm:text-3xl"
          >
            Planos transparentes, pagamento único via Pix
          </h2>
          <p className="mx-auto max-w-2xl text-sm text-[#5C4D42] sm:text-base">
            Crie gratuitamente, visualize como vai ficar e pague apenas uma vez
            quando estiver pronto para presentear.
          </p>
        </div>
      </ScrollReveal>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {PLAN_ORDER.map((planId, index) => {
          const plan = PLANS[planId];
          const features = getPlanFeatures(plan);

          const cardContent = (
            <>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xl font-semibold text-[#231B15]">
                    {plan.name}
                  </h3>
                  {plan.highlighted && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#8B2635] px-2.5 py-0.5 text-xs font-semibold text-white">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      Recomendado
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold tracking-tight text-[#231B15]">
                    {formatPriceCents(plan.priceCents)}
                  </span>
                  <span className="text-xs font-medium text-[#5C4D42]">
                    pagamento único
                  </span>
                </div>

                <ul className="mt-6 flex flex-col gap-2.5 text-sm text-[#5C4D42]">
                  {features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#8B2635]"
                        aria-hidden="true"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8">
                <Link
                  href="/criar/casal"
                  className={`inline-flex w-full items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635] ${
                    plan.highlighted
                      ? "bg-[#8B2635] text-white hover:bg-[#731E2B]"
                      : "border border-[#E5D9C8] bg-[#FAF6F0] text-[#231B15] hover:border-[#8B2635]/40 hover:bg-white"
                  }`}
                >
                  Começar com {plan.name}
                </Link>
              </div>
            </>
          );

          const cardClasses = `relative flex flex-col justify-between rounded-2xl border p-6 shadow-xs transition ${
            plan.highlighted
              ? "border-[#8B2635] bg-white ring-2 ring-[#8B2635]/15"
              : "border-[#E5D9C8] bg-white"
          }`;

          if (plan.highlighted) {
            return (
              <GlowCard key={plan.id} className={cardClasses}>
                {cardContent}
              </GlowCard>
            );
          }

          return (
            <ScrollReveal key={plan.id} delay={index * 0.1}>
              <article className={cardClasses}>
                {cardContent}
              </article>
            </ScrollReveal>
          );
        })}
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Verify it builds**

```bash
pnpm build 2>&1 | tail -5
```

- [ ] **Step 3: Commit**

```bash
git add src/components/landing/pricing-section.tsx
git commit -m "feat(landing): add scroll-reveal and glow animation to pricing section"
```

---

### Task 9: Integrate animations into FaqSection

**Files:**
- Modify: `src/components/landing/faq-section.tsx`

- [ ] **Step 1: Update faq-section.tsx with ScrollReveal**

Replace the entire content of `src/components/landing/faq-section.tsx` with:

```tsx
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { ScrollReveal } from "@/components/landing/scroll-reveal";

interface FaqItem {
  id: string;
  question: string;
  answer: string;
  hasTermsLink?: boolean;
}

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "prazo",
    question: "Quanto tempo demora para ficar pronto?",
    answer:
      "Você monta sua história em poucos minutos e ela vai ao ar na hora, imediatamente após a confirmação do Pix.",
  },
  {
    id: "edicao",
    question: "Posso editar depois de pagar?",
    answer:
      "Sim! No plano Essencial você pode editar por 30 dias após a compra; nos planos Completo e Inesquecível a edição fica liberada para sempre (sem suporte dedicado).",
  },
  {
    id: "expiracao",
    question: "O link ou QR Code expira?",
    answer:
      "Não, o link curto e o QR Code nunca expiram. Sua página permanece disponível para revisitar quando quiser.",
  },
  {
    id: "pagamento",
    question: "Como funciona o pagamento?",
    answer:
      "O pagamento é via Pix único pelo Mercado Pago, com confirmação instantânea e sem assinatura ou cobranças recorrentes.",
  },
  {
    id: "privacidade",
    question:
      "É seguro e privado? Posso colocar senha (PIN) e agendar a abertura?",
    answer:
      "Sim. As páginas usam tag noindex para não aparecerem em buscadores, contam com proteção por PIN validado no servidor e opção de entrega agendada para abrir somente na data e hora escolhidas.",
  },
  {
    id: "ia",
    question: "Preciso saber escrever bem? Como funciona a IA?",
    answer:
      'De jeito nenhum! Nossa entrevista guiada organiza suas memórias, o recurso "Melhorar com IA" refina o texto e a opção "Conte por áudio" transforma sua voz em história. Você decide e edita tudo antes de publicar.',
  },
  {
    id: "reembolso",
    question: "E se eu me arrepender? Tem reembolso?",
    answer:
      "Você pode visualizar toda a página antes de pagar e ainda conta com garantia de 7 dias conforme nossos termos de uso.",
    hasTermsLink: true,
  },
];

export function FaqSection() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="flex flex-col gap-6"
    >
      <ScrollReveal>
        <div className="flex flex-col gap-2 text-center">
          <h2
            id="faq-heading"
            className="text-2xl font-bold tracking-tight text-[#231B15] sm:text-3xl"
          >
            Perguntas frequentes
          </h2>
          <p className="mx-auto max-w-2xl text-sm text-[#5C4D42] sm:text-base">
            Tudo o que você precisa saber antes de criar seu presente digital.
          </p>
        </div>
      </ScrollReveal>

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3">
        {FAQ_ITEMS.map((item, index) => (
          <ScrollReveal key={item.id} delay={index * 0.05}>
            <details
              className="group rounded-2xl border border-[#E5D9C8] bg-white px-5 py-4 shadow-xs open:border-[#8B2635]/40"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-base font-semibold text-[#231B15] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]">
                <span>{item.question}</span>
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-[#8B2635] transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-[#5C4D42]">
                {item.answer}
                {item.hasTermsLink && (
                  <>
                    {" "}
                    <Link
                      href="/termos"
                      className="font-medium text-[#8B2635] underline underline-offset-2 hover:text-[#731E2B]"
                    >
                      Ver termos e garantia
                    </Link>
                    .
                  </>
                )}
              </p>
            </details>
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Verify it builds**

```bash
pnpm build 2>&1 | tail -5
```

- [ ] **Step 3: Commit**

```bash
git add src/components/landing/faq-section.tsx
git commit -m "feat(landing): add scroll-reveal animation to FAQ section"
```

---

### Task 10: Final build, visual check, and E2E smoke test

**Files:**
- No new files

- [ ] **Step 1: Full build**

```bash
pnpm build
```

Expected: clean build, no errors or warnings related to the new components.

- [ ] **Step 2: Run existing tests**

```bash
pnpm test --run 2>&1 | tail -20
```

Expected: all existing tests pass (new components have no unit tests — they're purely visual/decorative).

- [ ] **Step 3: Dev server visual check**

```bash
pnpm dev &
sleep 3
echo "Open http://localhost:3000 and verify:"
echo "1. Hero: gradient background, floating photos with parallax on scroll"
echo "2. Occasions: polaroid cards with staggered entry, hover straightens rotation"
echo "3. How it works: stepper line fills on scroll, circles activate progressively"
echo "4. Pricing: cards fade in, Completo has glow pulse"
echo "5. FAQ: items fade in staggered"
echo "6. All animations disabled when prefers-reduced-motion is on"
```

- [ ] **Step 4: Kill dev server and commit if any fixes were needed**

```bash
kill %1 2>/dev/null
```

If fixes were needed, commit them:
```bash
git add -A
git commit -m "fix(landing): polish animation details after visual review"
```
