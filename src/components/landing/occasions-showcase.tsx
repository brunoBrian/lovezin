"use client";

import {
  ArrowRight,
  Award,
  Cake,
  Flower2,
  Heart,
  PawPrint,
  Snowflake,
  Users,
} from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { OccasionCardLink } from "./landing-tracker";

export interface ShowcaseOccasionItem {
  id: string;
  label: string;
  heroTitle: string;
  heroSubtitle: string;
  ctaLabel: string;
  accentColor: string;
  bgColor: string;
  themeName: string;
}

const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

function OccasionIcon({
  id,
  className,
}: {
  id: string;
  className?: string;
}) {
  switch (id) {
    case "maes":
      return <Flower2 className={className} aria-hidden="true" />;
    case "pais":
      return <Award className={className} aria-hidden="true" />;
    case "natal":
      return <Snowflake className={className} aria-hidden="true" />;
    case "amizade":
      return <Users className={className} aria-hidden="true" />;
    case "aniversario":
      return <Cake className={className} aria-hidden="true" />;
    case "meu-pet":
      return <PawPrint className={className} aria-hidden="true" />;
    default:
      return <Heart className={className} aria-hidden="true" />;
  }
}

function EnvelopeOccasionCard({
  item,
  index,
}: {
  item: ShowcaseOccasionItem;
  index: number;
}) {
  const [hovered, setHovered] = useState(false);
  const tilt = index % 2 === 0 ? -1.4 : 1.4;

  return (
    <motion.li
      initial={{ opacity: 0, y: 28, rotate: tilt * 0.7 }}
      whileInView={{ opacity: 1, y: 0, rotate: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{
        duration: 0.55,
        delay: Math.min((index % 3) * 0.08, 0.24),
        ease: EASE_EDITORIAL,
      }}
      className="flex"
    >
      <motion.article
        onHoverStart={() => setHovered(true)}
        onHoverEnd={() => setHovered(false)}
        whileHover={{ y: -5 }}
        transition={{ type: "spring", stiffness: 320, damping: 24 }}
        className="group relative flex w-full flex-col justify-between overflow-hidden rounded-2xl border border-line bg-white p-6 shadow-xs transition-shadow duration-300 hover:border-brand/35 hover:shadow-lg"
      >
        {/* Subtle top accent glow on hover */}
        <motion.div
          aria-hidden="true"
          animate={{ opacity: hovered ? 0.14 : 0 }}
          transition={{ duration: 0.3 }}
          className="pointer-events-none absolute inset-x-0 top-0 h-28"
          style={{
            background: `radial-gradient(ellipse 80% 70% at 50% 0%, ${item.accentColor}, transparent 75%)`,
          }}
        />

        {/* Mini interactive 3D envelope */}
        <div className="relative mx-auto mb-5 mt-2 flex h-28 w-44 items-end justify-center">
          {/* Rising letter card inside the envelope */}
          <motion.div
            aria-hidden="true"
            animate={{
              y: hovered ? -26 : 0,
              scale: hovered ? 1.03 : 0.96,
              opacity: hovered ? 1 : 0.7,
            }}
            transition={{ type: "spring", stiffness: 280, damping: 22 }}
            className="absolute bottom-3 z-10 flex h-20 w-36 flex-col items-center justify-center rounded-lg border border-line px-3 py-2 text-center shadow-sm"
            style={{ backgroundColor: item.bgColor }}
          >
            <span
              className="text-[9px] font-semibold uppercase tracking-[0.18em]"
              style={{ color: item.accentColor }}
            >
              {item.themeName}
            </span>
            <div className="mt-1.5 h-1 w-16 rounded-full bg-ink/15" />
            <div className="mt-1 h-1 w-12 rounded-full bg-ink/10" />
          </motion.div>

          {/* Envelope pocket body */}
          <div
            aria-hidden="true"
            className="relative z-20 h-24 w-40 overflow-hidden rounded-xl border border-line bg-cream shadow-sm"
          >
            {/* Bottom triangular fold */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(150deg, transparent 49%, color-mix(in srgb, var(--color-line) 55%, transparent) 49.5%, color-mix(in srgb, var(--color-cream) 95%, transparent) 51%)",
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(210deg, transparent 49%, color-mix(in srgb, var(--color-line) 45%, transparent) 49.5%, color-mix(in srgb, var(--color-cream) 90%, transparent) 51%)",
              }}
            />
          </div>

          {/* Hinged top flap that opens on hover */}
          <motion.div
            aria-hidden="true"
            animate={{
              rotateX: hovered ? -155 : 0,
            }}
            transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
            style={{
              transformOrigin: "top center",
              transformPerspective: 500,
              zIndex: hovered ? 5 : 30,
            }}
            className="pointer-events-none absolute top-4 h-12 w-40"
          >
            <svg viewBox="0 0 160 52" className="h-full w-full drop-shadow-xs">
              <path
                d="M4 2 L156 2 L80 48 Z"
                fill="var(--color-cream)"
                stroke="var(--color-line)"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          </motion.div>

          {/* Wax seal with thematic icon */}
          <motion.div
            aria-hidden="true"
            animate={{
              scale: hovered ? 1.12 : 1,
              y: hovered ? 6 : 0,
              opacity: hovered ? 0.92 : 1,
            }}
            transition={{ type: "spring", stiffness: 340, damping: 20 }}
            className="pointer-events-none absolute top-11 z-40 flex h-9 w-9 items-center justify-center rounded-full text-white shadow-md ring-2 ring-white/80"
            style={{ backgroundColor: item.accentColor }}
          >
            <OccasionIcon id={item.id} className="h-4 w-4" />
          </motion.div>
        </div>

        {/* Text content */}
        <div className="relative z-10">
          <h3 className="text-xl font-semibold text-ink">
            <OccasionCardLink
              href={`/criar/${item.id}`}
              occasionId={item.id}
              className="transition hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              {item.label}
            </OccasionCardLink>
          </h3>
          <p className="mt-2 text-sm font-medium leading-snug text-ink/90">
            {item.heroTitle}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            {item.heroSubtitle}
          </p>
        </div>

        {/* Footer links */}
        <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-cream pt-4">
          <OccasionCardLink
            href={`/criar/${item.id}`}
            occasionId={item.id}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand transition-all hover:gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <span>{item.ctaLabel}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </OccasionCardLink>

          <Link
            href={`/exemplo/${item.id}`}
            aria-label={`Ver exemplo de ${item.label}`}
            className="rounded-lg border border-line bg-cream px-3 py-1.5 text-xs font-medium text-ink-soft transition hover:border-brand/40 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Ver exemplo
          </Link>
        </div>
      </motion.article>
    </motion.li>
  );
}

export function OccasionsShowcase({
  items,
}: {
  items: ShowcaseOccasionItem[];
}) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col gap-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.5, ease: EASE_EDITORIAL }}
          className="flex flex-col gap-1 text-center sm:text-left"
        >
          <h2
            id="occasions-heading"
            className="text-2xl font-bold tracking-tight text-ink sm:text-3xl"
          >
            Para qual ocasião você quer criar hoje?
          </h2>
          <p className="text-sm text-ink-soft sm:text-base">
            Escolha o formato ideal ou veja um exemplo real antes de começar.
          </p>
        </motion.div>

        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, i) => (
            <EnvelopeOccasionCard key={item.id} item={item} index={i} />
          ))}
        </ul>
      </div>
    </MotionConfig>
  );
}
