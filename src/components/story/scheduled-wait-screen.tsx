import { CalendarClock, Lock } from "lucide-react";
import { RelationshipCounter } from "@/components/story/relationship-counter";
import { ThemeWrapper } from "@/components/story/theme-wrapper";
import type { ThemeId } from "@/themes";

export interface ScheduledWaitScreenProps {
  openAtIso: string;
  occasionLabel: string;
  themeId: ThemeId;
}

function formatScheduledDatePtBr(openAtIso: string): string {
  const date = new Date(openAtIso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

/**
 * Server-rendered wait screen shown when a PAID story has `openAt` in the
 * future. Intentionally receives ZERO story content (no names, dedication,
 * moments, photos, or music) so nothing leaks before the scheduled moment.
 */
export function ScheduledWaitScreen({
  openAtIso,
  occasionLabel,
  themeId,
}: ScheduledWaitScreenProps) {
  const formattedDate = formatScheduledDatePtBr(openAtIso);

  return (
    <ThemeWrapper
      themeId={themeId}
      className="flex min-h-screen w-full items-center justify-center px-5 py-16"
    >
      <section
        aria-label="Presente agendado"
        className="mx-auto flex w-full max-w-xl flex-col items-center gap-6 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] px-6 py-10 text-center shadow-sm sm:px-10"
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--accent)]">
          <Lock className="h-6 w-6" aria-hidden="true" />
        </div>

        <div className="flex flex-col items-center gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
            {occasionLabel}
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight text-[var(--fg)] sm:text-4xl">
            Um presente especial está esperando por você
          </h1>
          <p className="mt-1 max-w-md text-sm leading-relaxed text-[var(--fg-muted)]">
            Esta história foi preparada com carinho e será liberada
            automaticamente no momento escolhido.
          </p>
        </div>

        {formattedDate ? (
          <p className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-1.5 text-xs font-medium text-[var(--fg)]">
            <CalendarClock
              className="h-3.5 w-3.5 text-[var(--accent)]"
              aria-hidden="true"
            />
            <span>
              Abertura em <time dateTime={openAtIso}>{formattedDate}</time>{" "}
              (horário de Brasília)
            </span>
          </p>
        ) : null}

        <div className="w-full">
          <RelationshipCounter
            kind="countdown"
            label="Contagem regressiva para abertura"
            startAt={openAtIso}
          />
        </div>

        <p className="text-xs text-[var(--fg-muted)]">
          Guarde este link e volte quando a contagem terminar.
        </p>
      </section>
    </ThemeWrapper>
  );
}
