"use client";

import { Gift, RotateCcw } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { ExpandableImage } from "@/components/ui/expandable-image";
import { formatDatePtBr } from "@/lib/format-date";
import {
  startTransition,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { GalleryGrid, type GalleryImage } from "./gallery-lightbox";
import { RelationshipCounter } from "./relationship-counter";
import { SealedMomentCard } from "./sealed-moment-card";
import { CelebrationAnimation } from "./celebration-animation";
import { Envelope3DCanvas } from "./envelope-3d/envelope-3d-canvas";
import type { StoryViewProps } from "./story-view";
import { ThemedAudioPlayer } from "./themed-audio-player";
import { ThemeWrapper } from "./theme-wrapper";
import { YoutubeMusicFacade } from "./youtube-music-facade";

export interface SurpriseExperienceProps extends Omit<
  StoryViewProps,
  "occasion"
> {
  occasion: StoryViewProps["occasion"] & {
    surprise: {
      envelopeCopy: string;
      climaxCopy: string;
    };
  };
  /** Optional slot rendered at the end of Act 4 (Climax), e.g. private ReactionForm. */
  footerSlot?: ReactNode;
  /** If set, this is a returning visitor — skip envelope and offer re-open. */
  firstOpenedAt?: string | null;
}

const ACT_LABELS = ["Envelope", "Dedicatória", "História", "Clímax"] as const;
const TOTAL_ACTS = ACT_LABELS.length;

function formatRecipientNames(names: string[]): string {
  const clean = names.map((n) => n.trim()).filter(Boolean);
  if (clean.length === 0) return "Nossa história";
  if (clean.length === 1) return clean[0]!;
  if (clean.length === 2) return `${clean[0]} & ${clean[1]}`;
  return `${clean.slice(0, -1).join(", ")} & ${clean[clean.length - 1]}`;
}

function shouldSkipOptimization(url: string): boolean {
  return (
    url.startsWith("blob:") ||
    url.startsWith("data:") ||
    url.startsWith("https://storage.googleapis.com/") ||
    url.includes("storage.googleapis.com/")
  );
}

const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

const ACT_TRANSITION_VARIANTS = {
  enter: (direction: number) => ({
    opacity: 0,
    y: direction >= 0 ? 28 : -20,
    scale: 0.985,
  }),
  center: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.48,
      ease: EASE_EDITORIAL,
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    y: direction >= 0 ? -18 : 18,
    scale: 0.99,
    transition: {
      duration: 0.24,
      ease: [0.4, 0, 1, 1] as const,
    },
  }),
};

const STAGGER_ITEM_VARIANTS = {
  hidden: { opacity: 0, y: 20, scale: 0.98 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.52,
      delay,
      ease: EASE_EDITORIAL,
    },
  }),
};

/* ------------------------------------------------------------------ */
/*  Animated moment card reveal (Act 2 — História)                    */
/* ------------------------------------------------------------------ */
function RevealMomentItem({
  children,
  index,
}: {
  children: ReactNode;
  index: number;
}) {
  const isFirst = index === 0;
  return (
    <motion.li
      className="flex flex-col gap-4"
      initial={{ opacity: 0, y: 32, scale: 0.96 }}
      animate={isFirst ? { opacity: 1, y: 0, scale: 1 } : undefined}
      whileInView={isFirst ? undefined : { opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{
        duration: 0.62,
        delay: isFirst ? 0.08 : Math.min((index % 3) * 0.06, 0.16),
        ease: EASE_EDITORIAL,
      }}
    >
      {children}
    </motion.li>
  );
}

/* ------------------------------------------------------------------ */
/*  Carta reveal — line-by-line animation (Item 19)                   */
/* ------------------------------------------------------------------ */
function CartaReveal({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, delay: 0.12, ease: EASE_EDITORIAL }}
      className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] p-6 shadow-sm sm:p-8"
    >
      <p className="font-[family-name:var(--font-display)] text-lg leading-relaxed sm:text-xl">
        {lines.map((line, i) => (
          <span
            key={i}
            className="inline-block motion-reduce:animate-none"
            style={{
              opacity: 0,
              animation: `line-reveal 0.6s ease-out ${0.28 + i * 0.14}s forwards`,
            }}
          >
            {line}
            {i < lines.length - 1 ? <br /> : null}
          </span>
        ))}
      </p>
    </motion.div>
  );
}

/**
 * 4-act interactive gift reveal experience for Completo & Inesquecível plans:
 * Act 0: Envelope -> Act 1: Dedicatória -> Act 2: História -> Act 3: Clímax.
 */
export function SurpriseExperience({
  occasion,
  themeId,
  backgroundAnimation,
  recipientNames,
  creatorName,
  dedication,
  intro,
  epilogue,
  counterStartAt,
  musicUrl,
  narrationAudioUrl,
  moments,
  galleryPhotos = [],
  galleryVideoUrl,
  footerSlot,
  firstOpenedAt,
  className,
}: SurpriseExperienceProps) {
  const isReturningVisitor = Boolean(firstOpenedAt);
  const [act, setAct] = useState(isReturningVisitor ? 2 : 0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isOpening, setIsOpening] = useState(false);

  const sortedMoments = [...moments].sort((a, b) => a.position - b.position);
  const regularMoments = sortedMoments.filter(
    (m) => !(m.kind === "SEALED" && m.isSealedLocked),
  );
  const sealedLockedMoments = sortedMoments.filter(
    (m) => m.kind === "SEALED" && m.isSealedLocked,
  );
  const titleText = formatRecipientNames(recipientNames);

  const goToAct = useCallback((nextAct: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_ACTS - 1, nextAct));
    startTransition(() => {
      setAct((prev) => {
        setDirection(clamped >= prev ? 1 : -1);
        return clamped;
      });
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const goNext = useCallback(() => {
    setDirection(1);
    startTransition(() => {
      setAct((prev) => {
        const next = Math.min(TOTAL_ACTS - 1, prev + 1);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return next;
      });
    });
  }, []);

  const goPrev = useCallback(() => {
    setDirection(-1);
    startTransition(() => {
      setAct((prev) => {
        const next = Math.max(0, prev - 1);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return next;
      });
    });
  }, []);

  /* Envelope open animation (Three.js wax-seal + flap + letter reveal) */
  const handleOpenEnvelope = useCallback(() => {
    startTransition(() => {
      setIsOpening(true);
    });
  }, []);

  const handleEnvelopeOpenComplete = useCallback(() => {
    setDirection(1);
    startTransition(() => {
      setAct(1);
      setIsOpening(false);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goPrev();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goNext, goPrev]);

  const galleryImagesForLightbox: GalleryImage[] = galleryPhotos.map((p) => ({
    id: p.id,
    url: p.url,
    alt: p.alt || "Foto da história",
    unoptimized: shouldSkipOptimization(p.url),
  }));

  return (
    <MotionConfig reducedMotion="user">
      <ThemeWrapper
        themeId={themeId}
        backgroundAnimation={backgroundAnimation}
        className={
          className ? `min-h-full w-full ${className}` : "min-h-screen w-full"
        }
      >
        <div className="mx-auto flex min-h-[70vh] max-w-2xl flex-col justify-between gap-8 px-5 py-10 sm:px-8 sm:py-14">
          {/* Step Indicator */}
          <nav
            aria-label="Atos da história"
            className="flex items-center justify-center"
          >
            <ol className="flex items-center gap-1.5">
              {ACT_LABELS.map((label, index) => {
                const isCurrent = index === act;
                const isCompleted = index < act;
                return (
                  <li key={label}>
                    <motion.button
                      type="button"
                      aria-label={`Ir para ato ${index + 1}: ${label}`}
                      aria-current={isCurrent ? "step" : undefined}
                      onClick={() => goToAct(index)}
                      animate={{
                        width: isCurrent ? 28 : 8,
                        opacity: isCurrent ? 1 : isCompleted ? 0.72 : 0.45,
                      }}
                      whileHover={{ scale: 1.15 }}
                      whileTap={{ scale: 0.92 }}
                      transition={{ type: "spring", stiffness: 360, damping: 28 }}
                      className={`block h-2 rounded-full ${
                        isCurrent
                          ? "bg-[var(--accent)]"
                          : isCompleted
                            ? "bg-[var(--accent)]"
                            : "bg-[var(--border)]"
                      }`}
                    />
                  </li>
                );
              })}
            </ol>
          </nav>

          {/* Active Act Content with directional step transitions */}
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={act}
              custom={direction}
              variants={ACT_TRANSITION_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              data-testid={`story-act-${act}`}
              className="flex flex-1 flex-col justify-center gap-8"
            >
          {/* ============================================================
              Act 0 — Envelope (Three.js procedural wax-sealed letter)
              ============================================================ */}
          {act === 0 ? (
            <section
              aria-label="Envelope"
              className="flex flex-col items-center gap-6 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] px-6 py-10 text-center shadow-sm sm:px-10 sm:py-14"
            >
              <Envelope3DCanvas
                themeId={themeId}
                isOpening={isOpening}
                onEnvelopeClick={handleOpenEnvelope}
                onOpenComplete={handleEnvelopeOpenComplete}
                ariaLabel={`Abrir carta para ${titleText}`}
                size="hero"
              />

              <div
                className={`flex flex-col items-center gap-2 transition-opacity duration-500 motion-reduce:transition-none ${
                  isOpening ? "opacity-40" : "opacity-100"
                }`}
              >
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-[var(--accent)]">
                  {occasion.label}
                </p>
                <h1 className="font-[family-name:var(--font-display)] text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
                  {titleText}
                </h1>
                {creatorName?.trim() ? (
                  <p className="mt-1 text-base leading-relaxed text-[var(--fg-muted)]">
                    {creatorName.trim()} preparou isto para{" "}
                    {recipientNames.filter((n) => n.trim()).length > 1
                      ? "vocês"
                      : "você"}
                  </p>
                ) : (
                  <p className="mt-1 text-base leading-relaxed text-[var(--fg-muted)]">
                    Alguém preparou algo especial para{" "}
                    {recipientNames.filter((n) => n.trim()).length > 1
                      ? "vocês"
                      : "você"}
                  </p>
                )}
                {counterStartAt && occasion.counter.kind !== "none" ? (
                  <div className="mt-2">
                    <RelationshipCounter
                      kind={occasion.counter.kind}
                      label={occasion.counter.label}
                      startAt={counterStartAt}
                      compact
                    />
                  </div>
                ) : null}
              </div>

              <button
                type="button"
                onClick={handleOpenEnvelope}
                disabled={isOpening}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-7 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 motion-reduce:transition-none disabled:opacity-60"
              >
                <Gift className="h-4 w-4" aria-hidden="true" />
                {isOpening ? "Abrindo carta..." : "Abrir presente"}
              </button>
            </section>
          ) : null}

          {/* ============================================================
              Act 1 — Dedicatória (Item 19: line-by-line reveal)
              ============================================================ */}
          {act === 1 ? (
            <section aria-label="Dedicatória" className="flex flex-col gap-6">
              <motion.header
                variants={STAGGER_ITEM_VARIANTS}
                initial="hidden"
                animate="visible"
                custom={0.04}
                className="text-center"
              >
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-[var(--accent)]">
                  Para {titleText}
                </p>
              </motion.header>

              {intro?.trim() ? (
                <motion.p
                  variants={STAGGER_ITEM_VARIANTS}
                  initial="hidden"
                  animate="visible"
                  custom={0.14}
                  className="whitespace-pre-line text-center text-base leading-relaxed text-[var(--fg-muted)]"
                >
                  {intro.trim()}
                </motion.p>
              ) : null}

              {dedication.trim() ? (
                <CartaReveal text={dedication.trim()} />
              ) : null}

              {narrationAudioUrl ? (
                <motion.div
                  variants={STAGGER_ITEM_VARIANTS}
                  initial="hidden"
                  animate="visible"
                  custom={0.35}
                >
                  <ThemedAudioPlayer
                    src={narrationAudioUrl}
                    label="Ouvir a história contada"
                  />
                </motion.div>
              ) : null}

              {/* Item 21: "Continuar" button instead of bottom nav */}
              <motion.div
                variants={STAGGER_ITEM_VARIANTS}
                initial="hidden"
                animate="visible"
                custom={0.42}
                className="flex justify-center pt-4"
              >
                <motion.button
                  type="button"
                  onClick={goNext}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-7 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 motion-reduce:transition-none"
                >
                  Continuar
                </motion.button>
              </motion.div>
            </section>
          ) : null}

          {/* ============================================================
              Act 2 — História (Momentos + Galeria com animações em cascata)
              ============================================================ */}
          {act === 2 ? (
            <section aria-label="História" className="flex flex-col gap-8">
              {regularMoments.length > 0 ? (
                <ol className="flex flex-col gap-6">
                  {regularMoments.map((moment, index) => {
                    if (moment.kind === "SEALED") {
                      return (
                        <RevealMomentItem key={moment.id} index={index}>
                          <SealedMomentCard moment={moment} themeId={themeId} />
                        </RevealMomentItem>
                      );
                    }

                    return (
                      <RevealMomentItem key={moment.id} index={index}>
                        {moment.transition?.trim() ? (
                          <motion.p
                            data-testid={`moment-transition-${moment.id}`}
                            initial={{ opacity: 0, y: 10 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, amount: 0.3 }}
                            transition={{
                              duration: 0.45,
                              ease: EASE_EDITORIAL,
                            }}
                            className="px-4 text-center text-sm italic text-[var(--fg-muted)]"
                          >
                            {moment.transition.trim()}
                          </motion.p>
                        ) : null}
                        <motion.article
                          whileHover={{ y: -3 }}
                          transition={{
                            type: "spring",
                            stiffness: 320,
                            damping: 26,
                          }}
                          className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] shadow-sm transition-shadow duration-300 hover:shadow-md"
                        >
                          {moment.photoUrl ? (
                            <motion.div
                              initial={{ scale: 1.06, opacity: 0.85 }}
                              whileInView={{ scale: 1, opacity: 1 }}
                              viewport={{ once: true, amount: 0.15 }}
                              transition={{
                                duration: 0.72,
                                ease: EASE_EDITORIAL,
                              }}
                              className="relative aspect-[4/3] w-full overflow-hidden"
                            >
                              <ExpandableImage
                                src={moment.photoUrl}
                                alt={moment.photoAlt || moment.title}
                                unoptimized={shouldSkipOptimization(
                                  moment.photoUrl,
                                )}
                                sizes="(max-width: 768px) 100vw, 640px"
                              />
                            </motion.div>
                          ) : null}
                          <div className="p-5 sm:p-6">
                            {moment.date?.trim() ? (
                              <p className="text-xs font-medium uppercase tracking-widest text-[var(--accent)]">
                                {formatDatePtBr(moment.date.trim())}
                              </p>
                            ) : null}
                            <h3 className="mt-1 font-[family-name:var(--font-display)] text-xl font-semibold">
                              {moment.title}
                            </h3>
                            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[var(--fg-muted)] sm:text-base">
                              {moment.text}
                            </p>
                            {moment.mediaUrl && moment.mediaKind === "AUDIO" ? (
                              <div className="mt-4">
                                <ThemedAudioPlayer
                                  src={moment.mediaUrl}
                                  label={`Áudio: ${moment.title}`}
                                />
                              </div>
                            ) : null}
                            {moment.mediaUrl && moment.mediaKind === "VIDEO" ? (
                              <div className="mt-4 overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-black/90">
                                <video
                                  controls
                                  playsInline
                                  preload="metadata"
                                  src={moment.mediaUrl}
                                  aria-label={`Vídeo do momento ${moment.title}`}
                                  className="max-h-96 w-full"
                                />
                              </div>
                            ) : null}
                          </div>
                        </motion.article>
                      </RevealMomentItem>
                    );
                  })}
                </ol>
              ) : (
                <p className="rounded-[var(--radius)] border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--fg-muted)]">
                  Os momentos desta história aparecerão aqui.
                </p>
              )}

              {/* Gallery with 3 interactive styles + full-screen lightbox (Item 22) */}
              {galleryPhotos.length > 0 ? (
                <section
                  aria-label="Galeria de fotos"
                  className="flex flex-col gap-4"
                >
                  <motion.h3
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ duration: 0.5, ease: EASE_EDITORIAL }}
                    className="text-center font-[family-name:var(--font-display)] text-2xl font-semibold"
                  >
                    Galeria
                  </motion.h3>
                  <GalleryGrid images={galleryImagesForLightbox} />
                </section>
              ) : null}

              {galleryVideoUrl ? (
                <motion.section
                  aria-label="Vídeo da galeria"
                  initial={{ opacity: 0, y: 24, scale: 0.98 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.55, ease: EASE_EDITORIAL }}
                  className="flex flex-col gap-4"
                >
                  <div className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-black/90 shadow-sm">
                    <video
                      controls
                      playsInline
                      preload="metadata"
                      src={galleryVideoUrl}
                      aria-label="Vídeo da história"
                      className="max-h-96 w-full"
                    />
                  </div>
                </motion.section>
              ) : null}

              {/* Item 21: "Continuar" button */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
                className="flex justify-center pt-4"
              >
                <motion.button
                  type="button"
                  onClick={goNext}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-7 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 motion-reduce:transition-none"
                >
                  Continuar
                </motion.button>
              </motion.div>
            </section>
          ) : null}

          {/* ============================================================
              Act 3 — Clímax
              ============================================================ */}
          {act === 3 ? (
            <section
              aria-label="Clímax"
              className="flex flex-col items-center gap-8 text-center"
            >
              <CelebrationAnimation themeId={themeId} />

              {counterStartAt && occasion.counter.kind !== "none" ? (
                <motion.div
                  variants={STAGGER_ITEM_VARIANTS}
                  initial="hidden"
                  animate="visible"
                  custom={0.08}
                  className="w-full"
                >
                  <RelationshipCounter
                    kind={occasion.counter.kind}
                    label={occasion.counter.label}
                    startAt={counterStartAt}
                  />
                </motion.div>
              ) : null}

              {galleryPhotos.length > 0 ? (
                <motion.div
                  variants={STAGGER_ITEM_VARIANTS}
                  initial="hidden"
                  animate="visible"
                  custom={0.18}
                  className="relative w-full overflow-hidden rounded-[var(--radius)] border border-[var(--border)] shadow-sm"
                >
                  <ExpandableImage
                    src={galleryPhotos[galleryPhotos.length - 1]!.url}
                    alt={
                      galleryPhotos[galleryPhotos.length - 1]!.alt ||
                      "Foto especial"
                    }
                    unoptimized={shouldSkipOptimization(
                      galleryPhotos[galleryPhotos.length - 1]!.url,
                    )}
                    sizes="(max-width: 768px) 100vw, 640px"
                  />
                </motion.div>
              ) : null}

              {epilogue?.trim() ? (
                <motion.div
                  variants={STAGGER_ITEM_VARIANTS}
                  initial="hidden"
                  animate="visible"
                  custom={0.28}
                  className="w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] p-8 shadow-sm sm:p-10"
                >
                  <p className="whitespace-pre-line font-[family-name:var(--font-display)] text-xl leading-relaxed sm:text-2xl">
                    {epilogue.trim()}
                  </p>
                </motion.div>
              ) : null}

              <motion.p
                variants={STAGGER_ITEM_VARIANTS}
                initial="hidden"
                animate="visible"
                custom={0.36}
                className="font-[family-name:var(--font-display)] text-2xl font-semibold leading-snug sm:text-3xl"
              >
                {occasion.surprise.climaxCopy}
              </motion.p>

              {sealedLockedMoments.length > 0 ? (
                <motion.section
                  aria-label="Cartas lacradas"
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.52, ease: EASE_EDITORIAL }}
                  className="flex w-full flex-col gap-4"
                >
                  <h3 className="font-[family-name:var(--font-display)] text-2xl font-semibold">
                    Para abrir depois
                  </h3>
                  <ol className="flex flex-col gap-4">
                    {sealedLockedMoments.map((moment) => (
                      <li key={moment.id}>
                        <SealedMomentCard moment={moment} themeId={themeId} />
                      </li>
                    ))}
                  </ol>
                </motion.section>
              ) : null}

              {footerSlot ? (
                <motion.div
                  variants={STAGGER_ITEM_VARIANTS}
                  initial="hidden"
                  animate="visible"
                  custom={0.44}
                  className="w-full"
                >
                  {footerSlot}
                </motion.div>
              ) : null}

              {/* Item 21: "Rever do início" / Item 42: "Abrir como surpresa" */}
              <motion.button
                type="button"
                onClick={() => goToAct(0)}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-5 py-2.5 text-sm font-medium transition hover:opacity-85 motion-reduce:transition-none"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {isReturningVisitor
                  ? "Abrir de novo como surpresa"
                  : "Rever do início"}
              </motion.button>

              <footer className="w-full border-t border-[var(--border)] pt-6 text-center text-xs text-[var(--fg-muted)]">
                Feito com{" "}
                <a
                  href="https://recordarme.com.br"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium underline underline-offset-2 transition-colors hover:text-[var(--accent)]"
                >
                  Recordarme
                </a>
              </footer>
            </section>
          ) : null}
            </motion.div>
          </AnimatePresence>

          {/* Persistent soundtrack across Acts 1-3 — compact mode (Item 24) */}
          {act >= 1 && musicUrl ? (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE_EDITORIAL }}
              className="mx-auto w-full max-w-sm"
            >
              <YoutubeMusicFacade url={musicUrl} compact />
            </motion.div>
          ) : null}
        </div>
      </ThemeWrapper>
    </MotionConfig>
  );
}
