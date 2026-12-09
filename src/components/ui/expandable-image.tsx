"use client";

import Image from "next/image";
import { Expand, X } from "lucide-react";
import { startTransition, useEffect, useRef, useState } from "react";

export interface ExpandableImageProps {
  src: string;
  alt: string;
  sizes: string;
  unoptimized?: boolean;
  className?: string;
  containerClassName?: string;
  expandLabel?: string;
}

/**
 * Clickable image wrapper that opens a full-screen accessible `<dialog>` lightbox
 * on click and closes on Escape, backdrop click, or close button.
 */
export function ExpandableImage({
  src,
  alt,
  sizes,
  unoptimized = false,
  className = "object-cover",
  containerClassName = "relative h-full w-full",
  expandLabel,
}: ExpandableImageProps) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        if (typeof dialog.showModal === "function") {
          dialog.showModal();
        } else {
          dialog.setAttribute("open", "");
        }
      }
    } else if (dialog.open) {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    }
  }, [open]);

  function closeModal() {
    startTransition(() => setOpen(false));
  }

  return (
    <>
      <button
        type="button"
        onClick={() => startTransition(() => setOpen(true))}
        aria-label={expandLabel ?? `Ampliar imagem: ${alt}`}
        className={`group block cursor-zoom-in overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 ${containerClassName}`}
      >
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized={unoptimized}
          sizes={sizes}
          className={`${className} transition-transform duration-300 group-hover:scale-[1.02]`}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white opacity-0 shadow-xs backdrop-blur-xs transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          <Expand className="h-3.5 w-3.5" />
        </span>
      </button>

      {open ? (
        <dialog
          ref={dialogRef}
          aria-label={`Visualização ampliada: ${alt}`}
          onCancel={(e) => {
            e.preventDefault();
            closeModal();
          }}
          onClick={(e) => {
            if (e.target === dialogRef.current) {
              closeModal();
            }
          }}
          className="fixed inset-0 m-auto max-h-[95vh] w-[min(95vw,64rem)] max-w-none overflow-visible rounded-xl border border-white/15 bg-neutral-950/95 p-3 text-white shadow-2xl backdrop:bg-black/80 backdrop:backdrop-blur-xs sm:p-4"
        >
          <div className="relative flex h-[80vh] w-full items-center justify-center">
            <button
              type="button"
              onClick={closeModal}
              aria-label="Fechar imagem ampliada"
              autoFocus
              className="absolute right-2 top-2 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/25 transition hover:bg-black focus-visible:outline-2 focus-visible:outline-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="relative h-full w-full">
              <Image
                src={src}
                alt={alt}
                fill
                unoptimized={unoptimized}
                sizes="95vw"
                className="object-contain"
              />
            </div>
          </div>
          {alt ? (
            <p className="mt-2 text-center text-xs text-neutral-300">{alt}</p>
          ) : null}
        </dialog>
      ) : null}
    </>
  );
}
