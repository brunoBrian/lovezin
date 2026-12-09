const formatter = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/**
 * Tries to parse a raw date string and format it as a human-readable
 * Portuguese date like "18 de setembro de 2025".
 *
 * Supported input formats: "YYYY-MM-DD", "DD/MM/YYYY".
 * If the string is not parseable as a date, it is returned unchanged
 * (users might have typed free-text dates).
 */
export function formatDatePtBr(raw: string): string {
  let date: Date | undefined;

  // Try "YYYY-MM-DD"
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    date = new Date(Number(y), Number(m) - 1, Number(d));
  }

  // Try "DD/MM/YYYY"
  if (!date) {
    const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(raw);
    if (brMatch) {
      const [, d, m, y] = brMatch;
      date = new Date(Number(y), Number(m) - 1, Number(d));
    }
  }

  if (!date || isNaN(date.getTime())) {
    return raw;
  }

  return formatter.format(date);
}
