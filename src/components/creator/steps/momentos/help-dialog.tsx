"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { startTransition, type ReactNode } from "react";

export interface HelpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
}

/** Diálogo dos atalhos de ajuda: mantém o editor no lugar (inclusive no mobile). */
export function HelpDialog({
  open,
  onOpenChange,
  title,
  children,
}: HelpDialogProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => startTransition(() => onOpenChange(next))}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl focus:outline-none"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-2">
            <Dialog.Title className="text-base font-semibold text-ink">
              {title}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={`Fechar ${title}`}
                className="flex h-11 w-11 items-center justify-center rounded-full text-ink-soft transition hover:bg-cream hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>
          <div className="overflow-y-auto p-5">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
