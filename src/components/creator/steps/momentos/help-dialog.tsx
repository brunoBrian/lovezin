"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { startTransition, useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export interface HelpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Bloqueia fechar por Esc/clique fora (ex.: gravando ou enviando áudio). */
  preventDismiss?: boolean;
  children: ReactNode;
}

/**
 * Diálogo dos atalhos de ajuda: mantém o editor no lugar (inclusive no mobile).
 *
 * O conteúdo fica sempre montado num nó próprio (portal React) que só é
 * anexado ao diálogo enquanto ele está aberto. Assim, fechar o diálogo não
 * descarta estado local do painel (gravação, transcrição, versões, LGPD…),
 * e o conteúdo fechado fica fora do documento e da árvore de acessibilidade.
 * (Não usamos `forceMount` do Radix: no modo modal ele aplicaria
 * `aria-hidden` ao resto da página mesmo com o diálogo fechado.)
 */
export function HelpDialog({
  open,
  onOpenChange,
  title,
  preventDismiss = false,
  children,
}: HelpDialogProps) {
  const [host] = useState<HTMLDivElement | null>(() =>
    typeof document === "undefined" ? null : document.createElement("div")
  );

  const hintId = useId();

  function blockIfBusy(event: Event) {
    if (preventDismiss) event.preventDefault();
  }

  return (
    <>
      {host ? createPortal(children, host) : null}
      <Dialog.Root
        open={open}
        onOpenChange={(next) => startTransition(() => onOpenChange(next))}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-[2px]" />
          <Dialog.Content
            aria-describedby={undefined}
            onEscapeKeyDown={blockIfBusy}
            onInteractOutside={blockIfBusy}
            className="fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl focus:outline-none"
          >
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-2">
              <Dialog.Title className="text-base font-semibold text-ink">
                {title}
              </Dialog.Title>
              <div className="flex items-center gap-2">
                {preventDismiss ? (
                  <p id={hintId} className="text-sm text-ink-soft">
                    Pare a gravação para fechar
                  </p>
                ) : null}
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label={`Fechar ${title}`}
                    aria-describedby={preventDismiss ? hintId : undefined}
                    disabled={preventDismiss}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-soft transition hover:bg-cream hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </Dialog.Close>
              </div>
            </div>
            <div
              className="overflow-y-auto p-5"
              ref={(slot) => {
                if (slot && host && host.parentNode !== slot) {
                  slot.appendChild(host);
                }
              }}
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
