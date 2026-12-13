"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ArrowRight, X } from "lucide-react";
import Link from "next/link";
import { startTransition, useState } from "react";
import type { PlanId } from "@/lib/plans";

export interface PlanOccasionOption {
  id: string;
  label: string;
  heroTitle: string;
  accentColor: string;
  bgColor: string;
}

export interface PlanSelectModalButtonProps {
  planId: PlanId;
  planName: string;
  highlighted?: boolean;
  occasions: PlanOccasionOption[];
}

/**
 * Opens an occasion picker modal when a user clicks a plan CTA on the Home page,
 * routing them to `/criar/[occasion]?plano=[planId]` instead of hardcoding `/criar/casal`.
 */
export function PlanSelectModalButton({
  planId,
  planName,
  highlighted = false,
  occasions,
}: PlanSelectModalButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => startTransition(() => setOpen(next))}
    >
      <Dialog.Trigger asChild>
        <button
          type="button"
          className={`inline-flex w-full cursor-pointer items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
            highlighted
              ? "bg-brand text-white hover:bg-brand-hover"
              : "border border-line bg-cream text-ink hover:border-brand/40 hover:bg-white"
          }`}
        >
          Começar com {planName}
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-neutral-950/55 backdrop-blur-xs" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-line bg-cream p-6 shadow-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-bold text-ink">
                Qual tipo de história você quer criar?
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-ink-soft">
                Plano selecionado:{" "}
                <strong className="text-brand">{planName}</strong>. Escolha
                a ocasião para começar.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Fechar seleção de ocasião"
                className="rounded-lg p-1.5 text-ink-soft transition hover:bg-white hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          <ul className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {occasions.map((occ) => (
              <li key={occ.id}>
                <Link
                  href={`/criar/${occ.id}?plano=${planId}`}
                  onClick={() => startTransition(() => setOpen(false))}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-line bg-white p-3.5 transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="h-8 w-8 shrink-0 rounded-full border border-black/10"
                      style={{
                        background: `linear-gradient(135deg, ${occ.accentColor}, ${occ.bgColor})`,
                      }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink group-hover:text-brand">
                        {occ.label}
                      </p>
                      <p className="truncate text-[11px] text-ink-soft">
                        {occ.heroTitle}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-ink-soft transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
