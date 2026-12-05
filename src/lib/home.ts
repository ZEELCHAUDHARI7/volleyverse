import { kickoffISO } from "./live-score.ts";
import type { Match } from "./types";

/**
 * WHAT THE HOME PAGE SHOWS: the pure decisions behind its fixtures list,
 * date labels, season numbers and Instagram strip, kept here so they are
 * tested rather than buried in JSX.
 */

type Fixture = Pick<Match, "id" | "status" | "dateISO" | "time">;

/**
 * Scheduled fixtures that have not kicked off yet, soonest first; equal
 * kick-offs go to the lower id. A fixture left "scheduled" from an earlier
 * day is skipped, the same rule pickNextFixture uses for the countdown.
 */
export function upcomingFixtures<M extends Fixture>(matches: M[], now: number = Date.now()): M[] {
  return matches
    .filter((m) => m.status === "scheduled" && Date.parse(kickoffISO(m)) > now)
    .sort((a, b) => {
      const d = Date.parse(kickoffISO(a)) - Date.parse(kickoffISO(b));
      return d !== 0 ? d : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
}

/** The local calendar date of a moment, as YYYY-MM-DD (not the UTC date). */
export function localDateISO(now: number): string {
  const d = new Date(now);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Whole days from one YYYY-MM-DD to another, on the calendar (no clock or zone involved). */
function daysBetween(fromISO: string, toISO: string): number {
  const at = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((at(toISO) - at(fromISO)) / 86_400_000);
}

/** "Yesterday", "Today", "Tomorrow", else "Sat 6 Dec". */
export function dayLabel(dateISO: string, todayISO: string): string {
  const diff = daysBetween(todayISO, dateISO);
  if (diff === -1) return "Yesterday";
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  const [y, m, d] = dateISO.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday} ${d} ${MONTHS[m - 1]}`;
}

/** Fixtures in order, grouped under their day label. */
export function groupByDay<M extends { dateISO: string }>(
  fixtures: M[],
  todayISO: string,
): Array<{ dateISO: string; label: string; items: M[] }> {
  const groups: Array<{ dateISO: string; label: string; items: M[] }> = [];
  for (const m of fixtures) {
    const last = groups[groups.length - 1];
    if (last && last.dateISO === m.dateISO) last.items.push(m);
    else groups.push({ dateISO: m.dateISO, label: dayLabel(m.dateISO, todayISO), items: [m] });
  }
  return groups;
}

/** Season-number tiles worth showing: a 0 before any live scoring reads as broken. */
export function tilesWithData<T extends { n: number }>(tiles: T[]): T[] {
  return tiles.filter((x) => x.n > 0);
}

/**
 * The embed address for an Instagram post or reel link, or null for anything
 * else. Only https links on instagram.com itself are accepted, so a mistyped
 * or hostile entry can never put another site in the page's iframe.
 */
export function instagramEmbedUrl(link: string): string | null {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.hostname !== "instagram.com" && url.hostname !== "www.instagram.com") return null;
  const parts = url.pathname.split("/").filter(Boolean);
  const at = parts.findIndex((p) => p === "p" || p === "reel");
  const code = at >= 0 ? parts[at + 1] : undefined;
  if (!code || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
  return `https://www.instagram.com/${parts[at]}/${code}/embed`;
}

/**
 * Results newest first. Two matches share a date on most match days, so the
 * kick-off time decides, then the match number.
 */
export function latestResults<M extends Pick<Match, "dateISO" | "time" | "matchNo">>(matches: M[]): M[] {
  return [...matches].sort((a, b) => {
    const d = kickoffISO(b).localeCompare(kickoffISO(a));
    return d !== 0 ? d : (b.matchNo ?? 0) - (a.matchNo ?? 0);
  });
}
