"use client";

import { startTransition, useEffect, useState } from "react";
import type { CounterKind } from "@/occasions";

export interface RelationshipCounterProps {
  kind: CounterKind;
  label: string;
  startAt: string | Date | null;
  /** When true, renders a single-line compact version without card styling. */
  compact?: boolean;
}

interface CalendarBreakdown {
  years: number;
  months: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function parseDate(value: string | Date | null): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function computeCalendarDiff(start: Date, end: Date): CalendarBreakdown {
  if (end.getTime() <= start.getTime()) {
    return { years: 0, months: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  let years = end.getUTCFullYear() - start.getUTCFullYear();
  let months = end.getUTCMonth() - start.getUTCMonth();
  let days = end.getUTCDate() - start.getUTCDate();
  let hours = end.getUTCHours() - start.getUTCHours();
  let minutes = end.getUTCMinutes() - start.getUTCMinutes();
  let seconds = end.getUTCSeconds() - start.getUTCSeconds();

  if (seconds < 0) {
    seconds += 60;
    minutes -= 1;
  }
  if (minutes < 0) {
    minutes += 60;
    hours -= 1;
  }
  if (hours < 0) {
    hours += 24;
    days -= 1;
  }
  if (days < 0) {
    const prevMonthLastDay = new Date(
      Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 0)
    ).getUTCDate();
    days += prevMonthLastDay;
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }

  return {
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days),
    hours: Math.max(0, hours),
    minutes: Math.max(0, minutes),
    seconds: Math.max(0, seconds),
  };
}

function computeCountdown(target: Date, now: Date) {
  const diffMs = Math.max(0, target.getTime() - now.getTime());
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, finished: diffMs === 0 };
}

function pluralize(value: number, singular: string, plural: string): string {
  return value === 1 ? singular : plural;
}

/**
 * Live counter component supporting `time-together`, `days-since`, `age`,
 * `countdown`, and `none` (returns `null`).
 */
function formatCompactValue(
  kind: CounterKind,
  referenceDate: Date,
  now: Date,
  label: string
): { text: string; isoDate: string } {
  const isoDate = referenceDate.toISOString();

  if (kind === "time-together") {
    const diff = computeCalendarDiff(referenceDate, now);
    const totalDays = Math.max(
      0,
      Math.floor((now.getTime() - referenceDate.getTime()) / 86_400_000)
    );
    const parts: string[] = [];
    if (diff.years > 0)
      parts.push(`${diff.years} ${pluralize(diff.years, "ano", "anos")}`);
    if (diff.months > 0)
      parts.push(`${diff.months} ${pluralize(diff.months, "mês", "meses")}`);
    parts.push(
      `${totalDays.toLocaleString("pt-BR")} ${pluralize(totalDays, "dia", "dias")}`
    );
    return { text: `${label} ${parts.join(", ")}`, isoDate };
  }

  if (kind === "days-since") {
    const totalDays = Math.max(
      0,
      Math.floor((now.getTime() - referenceDate.getTime()) / 86_400_000)
    );
    return {
      text: `${label} ${totalDays.toLocaleString("pt-BR")} ${pluralize(totalDays, "dia", "dias")}`,
      isoDate,
    };
  }

  if (kind === "age") {
    const diff = computeCalendarDiff(referenceDate, now);
    return {
      text: `${label} ${diff.years} ${pluralize(diff.years, "ano", "anos")}`,
      isoDate,
    };
  }

  // countdown
  const remaining = computeCountdown(referenceDate, now);
  if (remaining.finished) {
    const daysSince = Math.floor(
      (now.getTime() - referenceDate.getTime()) / 86_400_000
    );
    if (daysSince > 0) {
      return {
        text: `${daysSince.toLocaleString("pt-BR")} ${pluralize(daysSince, "dia", "dias")} desde a celebração`,
        isoDate,
      };
    }
    return { text: "Chegou o grande dia!", isoDate };
  }
  return {
    text: `${label} ${remaining.days}d ${remaining.hours}h ${remaining.minutes}m ${remaining.seconds}s`,
    isoDate,
  };
}

export function RelationshipCounter({
  kind,
  label,
  startAt,
  compact = false,
}: RelationshipCounterProps) {
  const referenceDate = parseDate(startAt);
  const [now, setNow] = useState<Date>(() => new Date());

  const shouldTick = kind !== "none" && referenceDate !== null;
  const intervalMs =
    kind === "time-together" || kind === "countdown" ? 1_000 : 60_000;

  useEffect(() => {
    if (!shouldTick) {
      return;
    }

    const syncNow = () => {
      startTransition(() => {
        setNow(new Date());
      });
    };

    const immediateTimer = window.setTimeout(syncNow, 0);
    const intervalTimer = window.setInterval(syncNow, intervalMs);

    return () => {
      window.clearTimeout(immediateTimer);
      window.clearInterval(intervalTimer);
    };
  }, [shouldTick, intervalMs]);

  if (kind === "none" || !referenceDate) {
    return null;
  }

  if (compact) {
    const { text, isoDate } = formatCompactValue(kind, referenceDate, now, label);
    return (
      <time
        dateTime={isoDate}
        suppressHydrationWarning
        className="text-sm tabular-nums text-[var(--fg-muted)]"
      >
        {text}
      </time>
    );
  }

  const isoDate = referenceDate.toISOString();

  if (kind === "time-together") {
    const diff = computeCalendarDiff(referenceDate, now);
    const units = [
      {
        testId: "counter-years",
        value: diff.years,
        unit: pluralize(diff.years, "ano", "anos"),
      },
      {
        testId: "counter-months",
        value: diff.months,
        unit: pluralize(diff.months, "mês", "meses"),
      },
      {
        testId: "counter-days",
        value: diff.days,
        unit: pluralize(diff.days, "dia", "dias"),
      },
      {
        testId: "counter-hours",
        value: diff.hours,
        unit: pluralize(diff.hours, "hora", "horas"),
      },
      {
        testId: "counter-minutes",
        value: diff.minutes,
        unit: pluralize(diff.minutes, "min", "min"),
      },
      {
        testId: "counter-seconds",
        value: diff.seconds,
        unit: pluralize(diff.seconds, "seg", "seg"),
      },
    ];

    return (
      <section
        aria-label={label}
        className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] p-5 text-center shadow-sm"
      >
        <p className="text-xs font-medium uppercase tracking-widest text-[var(--fg-muted)]">
          {label}
        </p>
        <time
          dateTime={isoDate}
          suppressHydrationWarning
          className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6"
        >
          {units.map((item) => (
            <div
              key={item.testId}
              className="flex flex-col items-center rounded-[var(--radius)] border border-[var(--border)] px-2 py-2.5"
            >
              <span
                data-testid={item.testId}
                suppressHydrationWarning
                className="font-[family-name:var(--font-display)] text-2xl font-semibold tabular-nums text-[var(--accent)]"
              >
                {item.value}
              </span>
              <span
                suppressHydrationWarning
                className="mt-0.5 text-xs text-[var(--fg-muted)]"
              >
                {item.unit}
              </span>
            </div>
          ))}
        </time>
      </section>
    );
  }

  if (kind === "days-since") {
    const totalDays = Math.max(
      0,
      Math.floor((now.getTime() - referenceDate.getTime()) / 86_400_000)
    );

    return (
      <section
        aria-label={label}
        className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] p-5 text-center shadow-sm"
      >
        <p className="text-xs font-medium uppercase tracking-widest text-[var(--fg-muted)]">
          {label}
        </p>
        <time
          dateTime={isoDate}
          suppressHydrationWarning
          className="mt-2 flex items-baseline justify-center gap-2"
        >
          <span
            data-testid="counter-total-days"
            suppressHydrationWarning
            className="font-[family-name:var(--font-display)] text-4xl font-semibold tabular-nums text-[var(--accent)]"
          >
            {totalDays}
          </span>
          <span
            suppressHydrationWarning
            className="text-sm text-[var(--fg-muted)]"
          >
            {pluralize(totalDays, "dia", "dias")}
          </span>
        </time>
      </section>
    );
  }

  if (kind === "age") {
    const diff = computeCalendarDiff(referenceDate, now);

    return (
      <section
        aria-label={label}
        className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] p-5 text-center shadow-sm"
      >
        <p className="text-xs font-medium uppercase tracking-widest text-[var(--fg-muted)]">
          {label}
        </p>
        <time
          dateTime={isoDate}
          suppressHydrationWarning
          className="mt-2 flex items-baseline justify-center gap-2"
        >
          <span
            data-testid="counter-age-years"
            suppressHydrationWarning
            className="font-[family-name:var(--font-display)] text-4xl font-semibold tabular-nums text-[var(--accent)]"
          >
            {diff.years}
          </span>
          <span
            suppressHydrationWarning
            className="text-sm text-[var(--fg-muted)]"
          >
            {pluralize(diff.years, "ano", "anos")}
          </span>
        </time>
      </section>
    );
  }

  // countdown
  const remaining = computeCountdown(referenceDate, now);
  const countdownUnits = [
    {
      testId: "counter-days",
      value: remaining.days,
      unit: pluralize(remaining.days, "dia", "dias"),
    },
    {
      testId: "counter-hours",
      value: remaining.hours,
      unit: pluralize(remaining.hours, "hora", "horas"),
    },
    {
      testId: "counter-minutes",
      value: remaining.minutes,
      unit: pluralize(remaining.minutes, "min", "min"),
    },
    {
      testId: "counter-seconds",
      value: remaining.seconds,
      unit: pluralize(remaining.seconds, "seg", "seg"),
    },
  ];

  return (
    <section
      aria-label={label}
      className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] p-5 text-center shadow-sm"
    >
      <p className="text-xs font-medium uppercase tracking-widest text-[var(--fg-muted)]">
        {label}
      </p>
      {remaining.finished ? (() => {
        const daysSince = Math.floor(
          (now.getTime() - referenceDate.getTime()) / 86_400_000
        );
        if (daysSince > 0) {
          return (
            <time
              dateTime={isoDate}
              suppressHydrationWarning
              className="mt-2 flex items-baseline justify-center gap-2"
            >
              <span
                suppressHydrationWarning
                className="font-[family-name:var(--font-display)] text-4xl font-semibold tabular-nums text-[var(--accent)]"
              >
                {daysSince}
              </span>
              <span
                suppressHydrationWarning
                className="text-sm text-[var(--fg-muted)]"
              >
                {pluralize(daysSince, "dia", "dias")} desde a celebração
              </span>
            </time>
          );
        }
        return (
          <p
            suppressHydrationWarning
            className="mt-2 font-[family-name:var(--font-display)] text-2xl font-semibold text-[var(--accent)]"
          >
            Chegou o grande dia!
          </p>
        );
      })() : (
        <time
          dateTime={isoDate}
          suppressHydrationWarning
          className="mt-3 grid grid-cols-4 gap-2"
        >
          {countdownUnits.map((item) => (
            <div
              key={item.testId}
              className="flex flex-col items-center rounded-[var(--radius)] border border-[var(--border)] px-2 py-2.5"
            >
              <span
                data-testid={item.testId}
                suppressHydrationWarning
                className="font-[family-name:var(--font-display)] text-2xl font-semibold tabular-nums text-[var(--accent)]"
              >
                {item.value}
              </span>
              <span
                suppressHydrationWarning
                className="mt-0.5 text-xs text-[var(--fg-muted)]"
              >
                {item.unit}
              </span>
            </div>
          ))}
        </time>
      )}
    </section>
  );
}
