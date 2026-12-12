import { ScrollReveal } from "@/components/landing/scroll-reveal";
import { ExpandableImage } from "@/components/ui/expandable-image";
import { formatDatePtBr } from "@/lib/format-date";
import type { CounterKind } from "@/occasions";
import type { BackgroundAnimation, ThemeId } from "@/themes";
import { GalleryGrid, type GalleryImage } from "./gallery-lightbox";
import { RelationshipCounter } from "./relationship-counter";
import { SealedMomentCard } from "./sealed-moment-card";
import { ThemedAudioPlayer } from "./themed-audio-player";
import { ThemeWrapper } from "./theme-wrapper";
import { YoutubeMusicFacade } from "./youtube-music-facade";

export interface StoryViewMoment {
  id: string;
  position: number;
  kind?: "STANDARD" | "AUDIO" | "VIDEO" | "SEALED";
  isSealedLocked?: boolean;
  unlockAtIso?: string | null;
  date?: string | null;
  title: string;
  text: string;
  transition?: string | null;
  photoUrl?: string | null;
  photoAlt?: string | null;
  mediaKind?: "AUDIO" | "VIDEO" | null;
  mediaUrl?: string | null;
}

export interface StoryViewPhoto {
  id: string;
  url: string;
  alt?: string | null;
}

export interface StoryViewProps {
  occasion: {
    id: string;
    label: string;
    counter: {
      kind: CounterKind;
      label: string;
    };
  };
  themeId: ThemeId;
  backgroundAnimation?: BackgroundAnimation | null;
  recipientNames: string[];
  creatorName?: string | null;
  dedication: string;
  intro?: string | null;
  epilogue?: string | null;
  counterStartAt?: string | Date | null;
  musicUrl?: string | null;
  narrationAudioUrl?: string | null;
  moments: StoryViewMoment[];
  galleryPhotos?: StoryViewPhoto[];
  galleryVideoUrl?: string | null;
  className?: string;
}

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
 * Pure presentation component for a Recordarme story.
 * Reused both on the public `/h/[code]` page (Server Component) and in the
 * live mobile preview frame inside the creator UI.
 */
export function StoryView({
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
  className,
}: StoryViewProps) {
  const sortedMoments = [...moments].sort((a, b) => a.position - b.position);
  const regularMoments = sortedMoments.filter(
    (m) => !(m.kind === "SEALED" && m.isSealedLocked)
  );
  const sealedLockedMoments = sortedMoments.filter(
    (m) => m.kind === "SEALED" && m.isSealedLocked
  );
  const titleText = formatRecipientNames(recipientNames);

  return (
    <ThemeWrapper
      themeId={themeId}
      backgroundAnimation={backgroundAnimation}
      className={
        className
          ? `min-h-full w-full ${className}`
          : "min-h-screen w-full"
      }
    >
      <div className="mx-auto flex max-w-2xl flex-col gap-8 px-5 py-10 sm:px-8 sm:py-14">
        <header className="text-center">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-[var(--accent)]">
            {occasion.label}
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-display)] text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            {titleText}
          </h1>
          {creatorName?.trim() ? (
            <p className="mt-3 text-sm text-[var(--fg-muted)]">
              {creatorName.trim()} preparou esta história para{" "}
              {recipientNames.filter((n) => n.trim()).length > 1
                ? "vocês"
                : "você"}
            </p>
          ) : null}
          {counterStartAt ? (
            <div className="mt-3">
              <RelationshipCounter
                kind={occasion.counter.kind}
                label={occasion.counter.label}
                startAt={counterStartAt}
                compact
              />
            </div>
          ) : null}
        </header>

        {intro?.trim() ? (
          <section
            aria-label="Introdução"
            className="text-center text-base leading-relaxed text-[var(--fg-muted)]"
          >
            <p className="whitespace-pre-line">{intro.trim()}</p>
          </section>
        ) : null}

        {musicUrl ? <YoutubeMusicFacade url={musicUrl} /> : null}

        {narrationAudioUrl ? (
          <ThemedAudioPlayer
            src={narrationAudioUrl}
            label="Ouvir a história contada"
          />
        ) : null}

        {dedication.trim() ? (
          <section
            aria-label="Dedicatória"
            className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] p-6 shadow-sm sm:p-8"
          >
            <p className="whitespace-pre-line font-[family-name:var(--font-display)] text-lg leading-relaxed sm:text-xl">
              {dedication.trim()}
            </p>
          </section>
        ) : null}

        {regularMoments.length > 0 ? (
          <section aria-label="Linha do tempo" className="flex flex-col gap-6">
            <h2 className="text-center font-[family-name:var(--font-display)] text-2xl font-semibold">
              Nossos momentos
            </h2>
            <ol className="flex flex-col gap-6">
              {regularMoments.map((moment, index) => {
                if (moment.kind === "SEALED") {
                  return (
                    <ScrollReveal key={moment.id} delay={index * 0.1} duration={0.5}>
                      <li className="flex flex-col gap-4">
                        <SealedMomentCard moment={moment} themeId={themeId} />
                      </li>
                    </ScrollReveal>
                  );
                }

                return (
                  <ScrollReveal key={moment.id} delay={index * 0.1} duration={0.5}>
                    <li className="flex flex-col gap-4">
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
                      </article>
                    </li>
                  </ScrollReveal>
                );
              })}
            </ol>
          </section>
        ) : null}

        {galleryPhotos.length > 0 ? (
          <section aria-label="Galeria de fotos" className="flex flex-col gap-4">
            <h2 className="text-center font-[family-name:var(--font-display)] text-2xl font-semibold">
              Galeria
            </h2>
            <GalleryGrid
              images={galleryPhotos.map((p) => ({
                id: p.id,
                url: p.url,
                alt: p.alt || "Foto da história",
                unoptimized: shouldSkipOptimization(p.url),
              }))}
            />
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

        {counterStartAt ? (
          <RelationshipCounter
            kind={occasion.counter.kind}
            label={occasion.counter.label}
            startAt={counterStartAt}
          />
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
          <section
            aria-label="Carta final"
            className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] p-8 text-center shadow-sm sm:p-10"
          >
            <p className="whitespace-pre-line font-[family-name:var(--font-display)] text-lg leading-relaxed sm:text-xl">
              {epilogue.trim()}
            </p>
          </section>
        ) : null}

        {sealedLockedMoments.length > 0 ? (
          <section aria-label="Cartas lacradas" className="flex flex-col gap-4">
            <h2 className="text-center font-[family-name:var(--font-display)] text-2xl font-semibold">
              Para abrir depois
            </h2>
            <ol className="flex flex-col gap-4">
              {sealedLockedMoments.map((moment) => (
                <li key={moment.id}>
                  <SealedMomentCard moment={moment} themeId={themeId} />
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        <footer className="border-t border-[var(--border)] pt-6 text-center text-xs text-[var(--fg-muted)]">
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
      </div>
    </ThemeWrapper>
  );
}
