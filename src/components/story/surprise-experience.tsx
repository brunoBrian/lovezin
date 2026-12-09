"use client";

import { Gift, RotateCcw } from "lucide-react";
import Image from "next/image";
import { ExpandableImage } from "@/components/ui/expandable-image";
import { formatDatePtBr } from "@/lib/format-date";
import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { GalleryLightbox, type GalleryImage } from "./gallery-lightbox";
import { RelationshipCounter } from "./relationship-counter";
import { SealedMomentCard } from "./sealed-moment-card";
import { CelebrationAnimation } from "./celebration-animation";
import type { StoryViewProps } from "./story-view";
import { ThemedAudioPlayer } from "./themed-audio-player";
import { ThemeWrapper } from "./theme-wrapper";
import { YoutubeMusicFacade } from "./youtube-music-facade";

export interface SurpriseExperienceProps
  extends Omit<StoryViewProps, "occasion"> {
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

/* ------------------------------------------------------------------ */
/*  Scroll-reveal hook for moment cards (Item 20)                     */
/* ------------------------------------------------------------------ */
function useScrollReveal() {
  const ref = useRef<HTMLLIElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, visible };
}

function RevealMomentItem({ children }: { children: ReactNode }) {
  const { ref, visible } = useScrollReveal();
  return (
    <li
      ref={ref}
      className="flex flex-col gap-4"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(1.5rem)",
        transition: "opacity 0.6s ease-out, transform 0.6s ease-out",
      }}
    >
      {children}
    </li>
  );
}

/* ------------------------------------------------------------------ */
/*  Carta reveal — line-by-line animation (Item 19)                   */
/* ------------------------------------------------------------------ */
function CartaReveal({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] p-6 shadow-sm sm:p-8">
      <p className="font-[family-name:var(--font-display)] text-lg leading-relaxed sm:text-xl">
        {lines.map((line, i) => (
          <span
            key={i}
            className="inline-block motion-reduce:animate-none"
            style={{
              opacity: 0,
              animation: `line-reveal 0.6s ease-out ${0.3 + i * 0.15}s forwards`,
            }}
          >
            {line}
            {i < lines.length - 1 ? <br /> : null}
          </span>
        ))}
      </p>
    </div>
  );
}

/**
 * 4-act interactive gift reveal experience for Completo & Inesquecível plans:
 * Act 0: Envelope -> Act 1: Dedicatória -> Act 2: História -> Act 3: Clímax.
 */
export function SurpriseExperience({
  occasion,
  themeId,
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
  const [isOpening, setIsOpening] = useState(false);

  const sortedMoments = [...moments].sort((a, b) => a.position - b.position);
  const regularMoments = sortedMoments.filter(
    (m) => !(m.kind === "SEALED" && m.isSealedLocked)
  );
  const sealedLockedMoments = sortedMoments.filter(
    (m) => m.kind === "SEALED" && m.isSealedLocked
  );
  const titleText = formatRecipientNames(recipientNames);

  const goToAct = useCallback((nextAct: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_ACTS - 1, nextAct));
    startTransition(() => {
      setAct(clamped);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const goNext = useCallback(() => {
    startTransition(() => {
      setAct((prev) => {
        const next = Math.min(TOTAL_ACTS - 1, prev + 1);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return next;
      });
    });
  }, []);

  const goPrev = useCallback(() => {
    startTransition(() => {
      setAct((prev) => {
        const next = Math.max(0, prev - 1);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return next;
      });
    });
  }, []);

  /* Envelope open animation (Item 18) */
  const handleOpenEnvelope = useCallback(() => {
    setIsOpening(true);
    setTimeout(() => {
      startTransition(() => {
        setAct(1);
        setIsOpening(false);
      });
    }, 700);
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
    <ThemeWrapper
      themeId={themeId}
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
                  <button
                    type="button"
                    aria-label={`Ir para ato ${index + 1}: ${label}`}
                    aria-current={isCurrent ? "step" : undefined}
                    onClick={() => goToAct(index)}
                    className={`h-2 rounded-full transition-all motion-reduce:transition-none ${
                      isCurrent
                        ? "w-6 bg-[var(--accent)]"
                        : isCompleted
                          ? "w-2 bg-[var(--accent)]/60"
                          : "w-2 bg-[var(--border)]"
                    }`}
                  />
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Active Act Content */}
        <div
          key={act}
          className="flex flex-1 flex-col justify-center gap-8 transition-opacity duration-300 motion-reduce:transition-none motion-reduce:animate-none"
        >
          {/* ============================================================
              Act 0 — Envelope (Item 18: animated opening)
              ============================================================ */}
          {act === 0 ? (
            <section
              aria-label="Envelope"
              className="flex flex-col items-center gap-6 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] px-6 py-12 text-center shadow-sm sm:px-10 sm:py-16"
              style={
                isOpening
                  ? {
                      animation: "envelope-lift 0.7s ease-out forwards",
                    }
                  : undefined
              }
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--accent)]">
                <Gift className="h-8 w-8" aria-hidden="true" />
              </div>

              <div className="flex flex-col items-center gap-2">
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
                Abrir presente
              </button>
            </section>
          ) : null}

          {/* ============================================================
              Act 1 — Dedicatória (Item 19: line-by-line reveal)
              ============================================================ */}
          {act === 1 ? (
            <section
              aria-label="Dedicatória"
              className="flex flex-col gap-6"
            >
              <header className="text-center">
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-[var(--accent)]">
                  Para {titleText}
                </p>
              </header>

              {intro?.trim() ? (
                <p
                  className="whitespace-pre-line text-center text-base leading-relaxed text-[var(--fg-muted)]"
                  style={{
                    opacity: 0,
                    animation: "line-reveal 0.6s ease-out 0.2s forwards",
                  }}
                >
                  {intro.trim()}
                </p>
              ) : null}

              {dedication.trim() ? (
                <CartaReveal text={dedication.trim()} />
              ) : null}

              {narrationAudioUrl ? (
                <div
                  style={{
                    opacity: 0,
                    animation: "line-reveal 0.6s ease-out 0.8s forwards",
                  }}
                >
                  <ThemedAudioPlayer
                    src={narrationAudioUrl}
                    label="Ouvir a história contada"
                  />
                </div>
              ) : null}

              {/* Item 21: "Continuar" button instead of bottom nav */}
              <div className="flex justify-center pt-4">
                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-7 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 motion-reduce:transition-none"
                >
                  Continuar
                </button>
              </div>
            </section>
          ) : null}

          {/* ============================================================
              Act 2 — História (Item 20: scroll-reveal moments)
              ============================================================ */}
          {act === 2 ? (
            <section
              aria-label="História"
              className="flex flex-col gap-8"
            >
              {regularMoments.length > 0 ? (
                <ol className="flex flex-col gap-6">
                  {regularMoments.map((moment) => {
                    if (moment.kind === "SEALED") {
                      return (
                        <RevealMomentItem key={moment.id}>
                          <SealedMomentCard moment={moment} />
                        </RevealMomentItem>
                      );
                    }

                    return (
                      <RevealMomentItem key={moment.id}>
                        {moment.transition?.trim() ? (
                          <p
                            data-testid={`moment-transition-${moment.id}`}
                            className="px-4 text-center text-sm italic text-[var(--fg-muted)]"
                          >
                            {moment.transition.trim()}
                          </p>
                        ) : null}
                        <article className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] shadow-sm">
                          {moment.photoUrl ? (
                            <div className="relative aspect-[4/3] w-full overflow-hidden">
                              <ExpandableImage
                                src={moment.photoUrl}
                                alt={moment.photoAlt || moment.title}
                                unoptimized={shouldSkipOptimization(
                                  moment.photoUrl
                                )}
                                sizes="(max-width: 768px) 100vw, 640px"
                              />
                            </div>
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
                            {moment.mediaUrl &&
                            moment.mediaKind === "AUDIO" ? (
                              <div className="mt-4">
                                <ThemedAudioPlayer
                                  src={moment.mediaUrl}
                                  label={`Áudio: ${moment.title}`}
                                />
                              </div>
                            ) : null}
                            {moment.mediaUrl &&
                            moment.mediaKind === "VIDEO" ? (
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
                        </article>
                      </RevealMomentItem>
                    );
                  })}
                </ol>
              ) : (
                <p className="rounded-[var(--radius)] border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--fg-muted)]">
                  Os momentos desta história aparecerão aqui.
                </p>
              )}

              {/* Gallery with full-screen lightbox (Item 22) */}
              {galleryPhotos.length > 0 ? (
                <GalleryLightbox images={galleryImagesForLightbox}>
                  {(openAt) => (
                    <section
                      aria-label="Galeria de fotos"
                      className="flex flex-col gap-4"
                    >
                      <h3 className="text-center font-[family-name:var(--font-display)] text-2xl font-semibold">
                        Galeria
                      </h3>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {galleryPhotos.map((photo, i) => (
                          <button
                            key={photo.id}
                            type="button"
                            onClick={() => openAt(i)}
                            aria-label={`Abrir foto ${i + 1}`}
                            className="group relative aspect-square cursor-zoom-in overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                          >
                            <Image
                              src={photo.url}
                              alt={photo.alt || "Foto da história"}
                              fill
                              unoptimized={shouldSkipOptimization(photo.url)}
                              sizes="(max-width: 768px) 50vw, 220px"
                              className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                            />
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                </GalleryLightbox>
              ) : null}

              {galleryVideoUrl ? (
                <section
                  aria-label="Vídeo da galeria"
                  className="flex flex-col gap-4"
                >
                  <div className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-black/90">
                    <video
                      controls
                      playsInline
                      preload="metadata"
                      src={galleryVideoUrl}
                      aria-label="Vídeo da história"
                      className="max-h-96 w-full"
                    />
                  </div>
                </section>
              ) : null}

              {/* Item 21: "Continuar" button */}
              <div className="flex justify-center pt-4">
                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-7 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 motion-reduce:transition-none"
                >
                  Continuar
                </button>
              </div>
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
                <div className="w-full">
                  <RelationshipCounter
                    kind={occasion.counter.kind}
                    label={occasion.counter.label}
                    startAt={counterStartAt}
                  />
                </div>
              ) : null}

              {galleryPhotos.length > 0 ? (
                <div className="relative w-full overflow-hidden rounded-[var(--radius)] border border-[var(--border)] shadow-sm">
                  <ExpandableImage
                    src={galleryPhotos[galleryPhotos.length - 1]!.url}
                    alt={
                      galleryPhotos[galleryPhotos.length - 1]!.alt ||
                      "Foto especial"
                    }
                    unoptimized={shouldSkipOptimization(
                      galleryPhotos[galleryPhotos.length - 1]!.url
                    )}
                    sizes="(max-width: 768px) 100vw, 640px"
                  />
                </div>
              ) : null}

              {epilogue?.trim() ? (
                <div className="w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] p-8 shadow-sm sm:p-10">
                  <p className="whitespace-pre-line font-[family-name:var(--font-display)] text-xl leading-relaxed sm:text-2xl">
                    {epilogue.trim()}
                  </p>
                </div>
              ) : null}

              <p className="font-[family-name:var(--font-display)] text-2xl font-semibold leading-snug sm:text-3xl">
                {occasion.surprise.climaxCopy}
              </p>

              {sealedLockedMoments.length > 0 ? (
                <section
                  aria-label="Cartas lacradas"
                  className="flex w-full flex-col gap-4"
                >
                  <h3 className="font-[family-name:var(--font-display)] text-2xl font-semibold">
                    Para abrir depois
                  </h3>
                  <ol className="flex flex-col gap-4">
                    {sealedLockedMoments.map((moment) => (
                      <li key={moment.id}>
                        <SealedMomentCard moment={moment} />
                      </li>
                    ))}
                  </ol>
                </section>
              ) : null}

              {footerSlot ? <div className="w-full">{footerSlot}</div> : null}

              {/* Item 21: "Rever do início" / Item 42: "Abrir como surpresa" */}
              <button
                type="button"
                onClick={() => goToAct(0)}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-5 py-2.5 text-sm font-medium transition hover:opacity-85 motion-reduce:transition-none"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {isReturningVisitor
                  ? "Abrir de novo como surpresa"
                  : "Rever do início"}
              </button>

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
        </div>

        {/* Persistent soundtrack across Acts 1-3 — compact mode (Item 24) */}
        {act >= 1 && musicUrl ? (
          <div className="mx-auto w-full max-w-sm">
            <YoutubeMusicFacade url={musicUrl} compact />
          </div>
        ) : null}
      </div>
    </ThemeWrapper>
  );
}
