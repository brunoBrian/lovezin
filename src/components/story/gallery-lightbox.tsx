"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Image from "next/image";
import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

export interface GalleryImage {
  id: string;
  url: string;
  alt: string;
  unoptimized?: boolean;
}

const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

interface GalleryLightboxProps {
  images: GalleryImage[];
  children: (openAt: (index: number) => void) => ReactNode;
}

function CoverflowGallery({
  images,
  openAt,
}: {
  images: GalleryImage[];
  openAt: (index: number) => void;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const touchStartX = useRef(0);
  const total = images.length;

  const prev = useCallback(() => {
    startTransition(() => setActiveIdx((c) => (c - 1 + total) % total));
  }, [total]);

  const next = useCallback(() => {
    startTransition(() => setActiveIdx((c) => (c + 1) % total));
  }, [total]);

  if (total === 0) return null;

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className="relative flex h-64 w-full items-center justify-center overflow-hidden sm:h-72"
        style={{ perspective: 1100 }}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]!.clientX;
        }}
        onTouchEnd={(e) => {
          if (total <= 1) return;
          const dx = e.changedTouches[0]!.clientX - touchStartX.current;
          if (Math.abs(dx) > 45) {
            if (dx > 0) prev();
            else next();
          }
        }}
      >
        {images.map((img, i) => {
          // Shortest circular offset around activeIdx
          let diff = i - activeIdx;
          if (total > 2) {
            if (diff > total / 2) diff -= total;
            if (diff < -total / 2) diff += total;
          }

          const absDiff = Math.abs(diff);
          if (absDiff > 2) return null;

          const isCenter = diff === 0;
          const translateX = diff * 56;
          const rotateY = diff * -34;
          const scale = isCenter ? 1 : absDiff === 1 ? 0.8 : 0.65;
          const opacity = isCenter ? 1 : absDiff === 1 ? 0.72 : 0.32;

          return (
            <motion.button
              key={img.id}
              type="button"
              onClick={() => {
                if (isCenter) openAt(i);
                else startTransition(() => setActiveIdx(i));
              }}
              aria-label={
                isCenter ? `Abrir foto ${i + 1}` : `Centralizar foto ${i + 1}`
              }
              animate={{
                x: `${translateX}%`,
                rotateY,
                scale,
                opacity,
                zIndex: 20 - absDiff * 5,
              }}
              transition={{ type: "spring", stiffness: 260, damping: 26 }}
              style={{ transformStyle: "preserve-3d" }}
              className={`absolute h-56 w-56 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:h-64 sm:w-64 ${
                isCenter
                  ? "cursor-zoom-in ring-2 ring-[var(--accent)]/40"
                  : "cursor-pointer"
              }`}
            >
              <Image
                src={img.url}
                alt={img.alt}
                fill
                unoptimized={img.unoptimized}
                sizes="260px"
                className="object-cover"
              />
              {isCenter ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent px-3 pb-2.5 pt-6 text-center text-xs font-medium text-white"
                >
                  {img.alt}
                </span>
              ) : null}
            </motion.button>
          );
        })}
      </div>

      {/* Coverflow controls */}
      {total > 1 ? (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={prev}
            aria-label="Foto anterior do coverflow"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg)] transition hover:border-[var(--accent)]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-1.5">
            {images.map((img, i) => (
              <button
                key={img.id}
                type="button"
                onClick={() => startTransition(() => setActiveIdx(i))}
                aria-label={`Ir para foto ${i + 1}`}
                aria-current={i === activeIdx ? "true" : undefined}
                className={`h-2 rounded-full transition-all ${
                  i === activeIdx
                    ? "w-6 bg-[var(--accent)]"
                    : "w-2 bg-[var(--border)] hover:bg-[var(--accent)]/50"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={next}
            aria-label="Próxima foto do coverflow"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg)] transition hover:border-[var(--accent)]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Self-contained 3D Coverflow gallery + fullscreen lightbox.
 */
export function GalleryGrid({ images }: { images: GalleryImage[] }) {
  return (
    <MotionConfig reducedMotion="user">
      <GalleryLightbox images={images}>
        {(openAt) => <CoverflowGallery images={images} openAt={openAt} />}
      </GalleryLightbox>
    </MotionConfig>
  );
}

export function GalleryLightbox({ images, children }: GalleryLightboxProps) {
  const [current, setCurrent] = useState(-1);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const touchStartX = useRef(0);

  const isOpen = current >= 0;

  const openAt = useCallback((index: number) => {
    startTransition(() => setCurrent(index));
  }, []);

  const close = useCallback(() => {
    startTransition(() => setCurrent(-1));
  }, []);

  const goPrev = useCallback(() => {
    startTransition(() =>
      setCurrent((c) => (c > 0 ? c - 1 : images.length - 1))
    );
  }, [images.length]);

  const goNext = useCallback(() => {
    startTransition(() =>
      setCurrent((c) => (c < images.length - 1 ? c + 1 : 0))
    );
  }, [images.length]);

  // Sync dialog open/close
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, goPrev, goNext]);

  const img = isOpen ? images[current] : null;

  return (
    <>
      {children(openAt)}

      <dialog
        ref={dialogRef}
        aria-label="Galeria de fotos em tela cheia"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) close();
        }}
        className="fixed inset-0 m-auto max-h-dvh max-w-dvw border-0 bg-black/95 p-0 text-white backdrop:bg-black/80 backdrop:backdrop-blur-sm"
      >
        {img ? (
          <div
            className="relative flex h-dvh w-dvw items-center justify-center"
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0]!.clientX;
            }}
            onTouchEnd={(e) => {
              const dx = e.changedTouches[0]!.clientX - touchStartX.current;
              if (Math.abs(dx) > 60) {
                if (dx > 0) goPrev();
                else goNext();
              }
            }}
          >
            {/* Close */}
            <button
              type="button"
              onClick={close}
              aria-label="Fechar galeria"
              autoFocus
              className="absolute right-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/20 transition hover:bg-black/80"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>

            {/* Counter */}
            <span className="absolute left-3 top-3 z-20 rounded-full bg-black/60 px-3 py-1 text-xs tabular-nums ring-1 ring-white/20">
              {current + 1} / {images.length}
            </span>

            {/* Prev */}
            {images.length > 1 ? (
              <button
                type="button"
                onClick={goPrev}
                aria-label="Foto anterior"
                className="absolute left-2 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white transition hover:bg-black/70 sm:left-4"
              >
                <ChevronLeft className="h-6 w-6" aria-hidden="true" />
              </button>
            ) : null}

            {/* Next */}
            {images.length > 1 ? (
              <button
                type="button"
                onClick={goNext}
                aria-label="Próxima foto"
                className="absolute right-2 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white transition hover:bg-black/70 sm:right-4"
              >
                <ChevronRight className="h-6 w-6" aria-hidden="true" />
              </button>
            ) : null}

            {/* Image with smooth crossfade + subtle zoom when switching photos */}
            <div className="relative h-full w-full p-4 sm:p-8">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={img.id}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.26, ease: EASE_EDITORIAL }}
                  className="relative h-full w-full"
                >
                  <Image
                    src={img.url}
                    alt={img.alt}
                    fill
                    unoptimized={img.unoptimized}
                    sizes="100vw"
                    className="object-contain"
                  />
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Caption */}
            {img.alt ? (
              <p className="absolute bottom-4 left-0 right-0 z-20 text-center text-xs text-neutral-300">
                {img.alt}
              </p>
            ) : null}
          </div>
        ) : null}
      </dialog>
    </>
  );
}
