"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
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

interface GalleryLightboxProps {
  images: GalleryImage[];
  children: (openAt: (index: number) => void) => ReactNode;
}

/**
 * Full-screen gallery lightbox with prev/next navigation and touch swipe.
 * Renders its children with an `openAt` callback to trigger the lightbox.
 */
/**
 * Self-contained gallery grid + lightbox for use in Server Components.
 * Renders the photo grid internally.
 */
export function GalleryGrid({ images }: { images: GalleryImage[] }) {
  return (
    <GalleryLightbox images={images}>
      {(openAt) => (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => openAt(i)}
              aria-label={`Abrir foto ${i + 1}`}
              className="group relative aspect-square cursor-zoom-in overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <Image
                src={img.url}
                alt={img.alt}
                fill
                unoptimized={img.unoptimized}
                sizes="(max-width: 768px) 50vw, 220px"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            </button>
          ))}
        </div>
      )}
    </GalleryLightbox>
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

            {/* Image */}
            <div className="relative h-full w-full p-4 sm:p-8">
              <Image
                key={img.id}
                src={img.url}
                alt={img.alt}
                fill
                unoptimized={img.unoptimized}
                sizes="100vw"
                className="object-contain"
              />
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
