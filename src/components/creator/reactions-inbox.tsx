"use client";

import { Lock, MessageSquareHeart, Mic, Trash2 } from "lucide-react";
import { startTransition, useState } from "react";
import { deleteReactionAction } from "@/actions/reaction";

export interface CreatorReactionItem {
  id: string;
  kind: "TEXT" | "AUDIO";
  text: string | null;
  audioUrl: string | null;
  durationSec: number | null;
  createdAt: string;
}

export interface ReactionsInboxProps {
  storyId: string;
  initialReactions: CreatorReactionItem[];
}

function formatDateTimePtBr(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

function formatDuration(seconds: number | null): string | null {
  if (!seconds || seconds <= 0) return null;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function ReactionsInbox({
  storyId,
  initialReactions,
}: ReactionsInboxProps) {
  const [reactions, setReactions] =
    useState<CreatorReactionItem[]>(initialReactions);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handleDelete(reactionId: string) {
    startTransition(() => {
      setDeletingId(reactionId);
      setErrorMessage(null);
    });

    void deleteReactionAction(storyId, reactionId).then((res) => {
      startTransition(() => {
        setDeletingId(null);
        if (res.ok) {
          setReactions((prev) => prev.filter((item) => item.id !== reactionId));
        } else {
          setErrorMessage(res.error);
        }
      });
    });
  }

  return (
    <section
      aria-label="Reações recebidas"
      className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <MessageSquareHeart
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-base font-semibold text-neutral-900">
              Reações recebidas ({reactions.length})
            </h2>
            <p className="mt-0.5 text-xs text-neutral-600">
              Mensagens e áudios enviados por quem abriu o seu presente. Nunca
              aparecem na página pública.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-medium text-neutral-700">
          <Lock className="h-3 w-3" aria-hidden="true" />
          Privado para você
        </span>
      </div>

      {errorMessage ? (
        <p role="alert" className="text-xs font-medium text-red-700">
          {errorMessage}
        </p>
      ) : null}

      {reactions.length === 0 ? (
        <p className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-4 text-center text-xs text-neutral-600">
          Nenhuma reação recebida ainda. Quando alguém responder ao seu
          presente, ela aparecerá aqui e você receberá um aviso por e-mail.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {reactions.map((reaction) => {
            const isDeleting = deletingId === reaction.id;
            const durationLabel = formatDuration(reaction.durationSec);

            return (
              <li
                key={reaction.id}
                className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-neutral-600">
                    {reaction.kind === "AUDIO" ? (
                      <span className="inline-flex items-center gap-1 font-medium text-neutral-800">
                        <Mic className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                        Áudio{durationLabel ? ` (${durationLabel})` : ""}
                      </span>
                    ) : (
                      <span className="font-medium text-neutral-800">
                        Mensagem de texto
                      </span>
                    )}
                    <span aria-hidden="true">·</span>
                    <time dateTime={reaction.createdAt}>
                      {formatDateTimePtBr(reaction.createdAt)}
                    </time>
                  </div>

                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => handleDelete(reaction.id)}
                    aria-label="Apagar reação"
                    className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {isDeleting ? "Apagando..." : "Apagar reação"}
                  </button>
                </div>

                {reaction.kind === "TEXT" && reaction.text ? (
                  <p className="whitespace-pre-line text-sm leading-relaxed text-neutral-900">
                    {reaction.text}
                  </p>
                ) : null}

                {reaction.kind === "AUDIO" && reaction.audioUrl ? (
                  <audio
                    controls
                    preload="metadata"
                    src={reaction.audioUrl}
                    className="w-full"
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
