import { Lock, MailOpen } from "lucide-react";
import Image from "next/image";
import type { ThemeId } from "@/themes";
import { Envelope3DCanvas } from "./envelope-3d/envelope-3d-canvas";
import type { StoryViewMoment } from "./story-view";

function isLocalPreviewUrl(url: string): boolean {
  return url.startsWith("blob:") || url.startsWith("data:");
}

function formatUnlockDatePtBr(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Sao_Paulo",
  }).formatToParts(date);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";

  const day = get("day");
  const month = get("month");
  const year = get("year");
  const hour = get("hour");
  const minute = get("minute");

  if (!day || !month || !year || !hour || !minute) {
    return "";
  }

  return `${day}/${month}/${year} às ${hour}:${minute}`;
}

export interface SealedMomentCardProps {
  moment: StoryViewMoment;
  themeId?: ThemeId;
}

/**
 * Renders a time-capsule ("Carta lacrada") moment.
 * When `moment.isSealedLocked` is true, displays a locked 3D wax-sealed envelope card with
 * ZERO secret text, transition, or photo URL. When unlocked, renders the
 * revealed letter card.
 */
export function SealedMomentCard({
  moment,
  themeId = "classico",
}: SealedMomentCardProps) {
  if (moment.isSealedLocked) {
    const formattedUnlock = formatUnlockDatePtBr(moment.unlockAtIso);

    return (
      <article
        aria-label={`Carta lacrada: ${moment.title}`}
        className="flex flex-col items-center gap-3 rounded-[var(--radius)] border border-dashed border-[var(--border)] bg-[var(--bg-elevated)] px-6 py-8 text-center shadow-sm"
      >
        <Envelope3DCanvas themeId={themeId} size="compact" />
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          {formattedUnlock && moment.unlockAtIso ? (
            <>
              Carta lacrada — abre em{" "}
              <time dateTime={moment.unlockAtIso}>{formattedUnlock}</time>
            </>
          ) : (
            "Carta lacrada"
          )}
        </p>
        <h3 className="font-[family-name:var(--font-display)] text-xl font-semibold">
          {moment.title}
        </h3>
        <p className="max-w-sm text-sm text-[var(--fg-muted)]">
          {formattedUnlock
            ? "Guarde este link — o conteúdo será revelado automaticamente na data e hora marcadas (horário de Brasília)."
            : "Esta carta será aberta automaticamente na data escolhida."}
        </p>
      </article>
    );
  }

  return (
    <div className="flex flex-col gap-4">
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
            <Image
              src={moment.photoUrl}
              alt={moment.photoAlt || moment.title}
              fill
              unoptimized={isLocalPreviewUrl(moment.photoUrl)}
              sizes="(max-width: 768px) 100vw, 640px"
              className="object-cover"
            />
          </div>
        ) : null}
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
              <MailOpen className="h-3 w-3" aria-hidden="true" />
              Carta revelada
            </span>
            {moment.date?.trim() ? (
              <p className="text-xs font-medium uppercase tracking-widest text-[var(--accent)]">
                {moment.date.trim()}
              </p>
            ) : null}
          </div>
          <h3 className="mt-2 font-[family-name:var(--font-display)] text-xl font-semibold">
            {moment.title}
          </h3>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[var(--fg-muted)] sm:text-base">
            {moment.text}
          </p>
          {moment.mediaUrl && moment.mediaKind === "AUDIO" ? (
            <div className="mt-4">
              <audio
                controls
                preload="metadata"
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
    </div>
  );
}
