import type { EventType, StatEvent } from "./types";
import { SET_TARGET } from "./rally.ts";

/**
 * PVL SCORING RULES the FIVB engine in rally.ts does not know.
 *
 * - Super Point: a team calls it before a rally. That rally is worth two to
 *   whoever wins it, so a lost call hands the opponent two. One per team per
 *   set, and only while the caller has SUPER_POINT_MAX points or fewer.
 * - Super Serve: an ace no receiver touched is worth two.
 * - A set to 15 goes to the first team to reach 15. A two-point lead is
 *   needed only once the set has stood level at 14-14.
 *
 * Both are recorded as events, so every score stays derivable from
 * stat_events: the call is a SUPER_POINT marker the calling team logs before
 * the serve, and a Super Serve is a SERVE_SUPER ace. See
 * docs/superpowers/specs/2026-12-05-super-point-super-serve-design.md.
 */

/**
 * A team may call its Super Point only while it has this many points or
 * fewer: up to 12, as the league owner confirmed on 2026-12-06.
 */
export const SUPER_POINT_MAX = 12;

/**
 * Points a rally is worth: two when a Super Point was called on it or it
 * ended on a Super Serve. The two never stack: a Super Serve on a Super
 * Point rally is still two.
 */
export function rallyPoints(endEvent: EventType, superPointCalled: boolean): 1 | 2 {
  return superPointCalled || endEvent === "SERVE_SUPER" ? 2 : 1;
}

/** Has this team already called its Super Point in this set of this match? */
export function superPointUsed(
  events: StatEvent[],
  matchId: string,
  teamId: string,
  setNo: number,
): boolean {
  return events.some(
    (e) =>
      e.type === "SUPER_POINT" && e.matchId === matchId && e.teamId === teamId && e.setNo === setNo,
  );
}

export interface SuperPointCheck {
  /** The calling team's score right now. */
  score: number;
  /** Has this team called it already this set? */
  used: boolean;
  /** Has anything been tapped in the rally in progress? */
  rallyStarted: boolean;
  /** Has either team called it on this rally? */
  called: boolean;
  setOver: boolean;
}

/** Why this team cannot call a Super Point now, or null when it can. */
export function superPointBlocked(c: SuperPointCheck): string | null {
  if (c.setOver) return "The set is over";
  if (c.used) return "Already used this set";
  if (c.called) return "A Super Point is already called on this rally";
  if (c.score > SUPER_POINT_MAX) return `Only up to ${SUPER_POINT_MAX} points`;
  if (c.rallyStarted) return "Call it before the serve";
  return null;
}

/** Did the set stand level at 14-14 at any of these scores? */
export function deuceReached(
  scores: { us: number; opp: number }[],
  target: number = SET_TARGET,
): boolean {
  return scores.some((s) => s.us === target - 1 && s.opp === target - 1);
}

/**
 * Is a PVL set over? First to `target`, or after a 14-14 deuce, a two-point
 * lead. Rallies can be worth two, so a set can end 15-14 or 16-14 without
 * ever reaching deuce.
 */
export function pvlSetOver(
  us: number,
  opp: number,
  deuce: boolean,
  target: number = SET_TARGET,
): boolean {
  if (Math.max(us, opp) < target) return false;
  return deuce ? Math.abs(us - opp) >= 2 : us !== opp;
}

/**
 * May the scorer close the set here on the referee's word? Offered in a
 * deuce the rules would play on, when the leader has `target` or more and
 * leads: the official #5 BT v KT set ended 21-20.
 */
export function canEndSetEarly(us: number, opp: number, target: number = SET_TARGET): boolean {
  return Math.max(us, opp) >= target && us !== opp;
}
