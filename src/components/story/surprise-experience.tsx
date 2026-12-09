"use client";

import { ChevronLeft, ChevronRight, Gift, RotateCcw, Sparkles } from "lucide-react";
import Image from "next/image";
import { ExpandableImage } from "@/components/ui/expandable-image";
import { formatDatePtBr } from "@/lib/format-date";
import {
  startTransition,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { RelationshipCounter } from "./relationship-counter";
import { SealedMomentCard } from "./sealed-moment-card";
import type { StoryViewProps } from "./story-view";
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
  /** Optional slot rendered at the end of Act 4 (Clímax), e.g. private ReactionForm. */
  footerSlot?: ReactNode;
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

/**
 * 4-act interactive gift reveal experience for Completo & Inesquecível plans:
 * Act 1: Envelope -> Act 2: Dedicatória -> Act 3: História -> Act 4: Clímax.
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
  className,
}: SurpriseExperienceProps) {
  const [act, setAct] = useState(0);

  const sortedMoments = [...moments].sort((a, b) => a.position - b.position);
  const titleText = formatRecipientNames(recipientNames);

  const goToAct = useCallback((nextAct: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_ACTS - 1, nextAct));
    startTransition(() => {
      setAct(clamped);
    });
  }, []);

  const goNext = useCallback(() => {
    startTransition(() => {
      setAct((prev) => Math.min(TOTAL_ACTS - 1, prev + 1));
    });
  }, []);

  const goPrev = useCallback(() => {
    startTransition(() => {
      setAct((prev) => Math.max(0, prev - 1));
    });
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
          {act === 0 ? (
            <section
              aria-label="Envelope"
              className="flex flex-col items-center gap-6 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] px-6 py-12 text-center shadow-sm sm:px-10 sm:py-16"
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
                onClick={goNext}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-7 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 motion-reduce:transition-none"
              >
                <Gift className="h-4 w-4" aria-hidden="true" />
                Abrir presente
              </button>
            </section>
          ) : null}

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
                <p className="whitespace-pre-line text-center text-base leading-relaxed text-[var(--fg-muted)]">
                  {intro.trim()}
                </p>
              ) : null}

              {dedication.trim() ? (
                <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] p-6 shadow-sm sm:p-8">
                  <p className="whitespace-pre-line font-[family-name:var(--font-display)] text-lg leading-relaxed sm:text-xl">
                    {dedication.trim()}
                  </p>
                </div>
              ) : null}

              {narrationAudioUrl ? (
                <div className="flex flex-col gap-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-sm">
                  <p className="text-sm font-semibold">
                    Aperte para ouvir a história contada
                  </p>
                  {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                  <audio
                    controls
                    playsInline
                    preload="auto"
                    src={narrationAudioUrl}
                    aria-label="Aperte para ouvir a história contada"
                    className="w-full"
                  />
                </div>
              ) : null}
            </section>
          ) : null}

          {act === 2 ? (
            <section
              aria-label="História"
              className="flex flex-col gap-8"
            >

              {sortedMoments.length > 0 ? (
                <ol className="flex flex-col gap-6">
                  {sortedMoments.map((moment) => {
                    if (moment.kind === "SEALED" || moment.isSealedLocked) {
                      return (
                        <li key={moment.id} className="flex flex-col gap-4">
                          <SealedMomentCard moment={moment} />
                        </li>
                      );
                    }

                    return (
                      <li key={moment.id} className="flex flex-col gap-4">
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
                                unoptimized={shouldSkipOptimization(moment.photoUrl)}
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
                            {moment.mediaUrl && moment.mediaKind === "AUDIO" ? (
                              <div className="mt-4">
                                {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                                <audio
                                  controls
                                  playsInline
                                  preload="auto"
                                  src={moment.mediaUrl}
                                  aria-label={`Áudio do momento ${moment.title}`}
                                  className="w-full"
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
                        </article>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="rounded-[var(--radius)] border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--fg-muted)]">
                  Os momentos desta história aparecerão aqui.
                </p>
              )}

              {galleryPhotos.length > 0 ? (
                <section
                  aria-label="Galeria de fotos"
                  className="flex flex-col gap-4"
                >
                  <h3 className="text-center font-[family-name:var(--font-display)] text-2xl font-semibold">
                    Galeria
                  </h3>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {galleryPhotos.map((photo) => (
                      <div
                        key={photo.id}
                        className="relative aspect-square overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)]"
                      >
                        <ExpandableImage
                          src={photo.url}
                          alt={photo.alt || "Foto da história"}
                          unoptimized={shouldSkipOptimization(photo.url)}
                          sizes="(max-width: 768px) 50vw, 220px"
                        />
                      </div>
                    ))}
                  </div>
                </section>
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
            </section>
          ) : null}

          {act === 3 ? (
            <section
              aria-label="Clímax"
              className="flex flex-col items-center gap-8 text-center"
            >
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
                    alt={galleryPhotos[galleryPhotos.length - 1]!.alt || "Foto especial"}
                    unoptimized={shouldSkipOptimization(galleryPhotos[galleryPhotos.length - 1]!.url)}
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

              {footerSlot ? <div className="w-full">{footerSlot}</div> : null}

              <footer className="w-full border-t border-[var(--border)] pt-6 text-center text-xs text-[var(--fg-muted)]">
                Feito com Recordarme
              </footer>
            </section>
          ) : null}
        </div>

        {/* Persistent soundtrack across Acts 2-4 so playback survives act transitions */}
        {act >= 1 && musicUrl ? (
          <div
            data-testid="persistent-music-player"
            className={
              act === 1
                ? "w-full"
                : "mx-auto w-full max-w-sm opacity-95 transition-all motion-reduce:transition-none"
            }
          >
            <YoutubeMusicFacade url={musicUrl} />
          </div>
        ) : null}

        {/* Act Navigation Controls */}
        {act > 0 ? (
          <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
            <button
              type="button"
              onClick={goPrev}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-medium transition hover:opacity-85 motion-reduce:transition-none"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Anterior
            </button>

            {act < TOTAL_ACTS - 1 ? (
              <button
                type="button"
                onClick={goNext}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-white transition hover:opacity-90 motion-reduce:transition-none"
              >
                Próximo
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => goToAct(0)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-medium transition hover:opacity-85 motion-reduce:transition-none"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Rever do início
              </button>
            )}
          </div>
        ) : null}
      </div>
    </ThemeWrapper>
  );
}
