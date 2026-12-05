/** The word for `n` of something: "ace", "aces". Pass the plural when adding "s" is wrong. */
export function pluralWord(n: number, singular: string, pluralForm = `${singular}s`): string {
  return n === 1 ? singular : pluralForm;
}

/** "1 point", "2 points". */
export function plural(n: number, singular: string, pluralForm?: string): string {
  return `${n} ${pluralWord(n, singular, pluralForm)}`;
}

/** A score to at most one decimal place: 2 → "2", 3.5 → "3.5". */
export function formatScore(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/**
 * A season's display name: "2026" → "Season 2026". A name that already starts
 * with the word Season ("Season 5", as the PVL load names it) is shown as
 * typed, so it never reads "Season Season 5".
 */
export function seasonLabel(name: string): string {
  const trimmed = name.trim();
  return /^season\b/i.test(trimmed) ? trimmed : `Season ${trimmed}`;
}
