import { matchTarget } from "./rally.ts";
import type { MatchSet } from "./types";

/**
 * The saved set scores a correction would delete: every set in `before` whose
 * number is missing from `after`. A blank set in the editor means "not played",
 * so clearing boxes removes sets — the review page asks before saving that.
 */
export function removedSets(before: MatchSet[], after: MatchSet[]): MatchSet[] {
  const kept = new Set(after.map((s) => s.setNo));
  return before.filter((s) => !kept.has(s.setNo));
}

/**
 * Could this score end a set? A match does not record which tracker scored
 * it: /spikes plays every set to 15 under PVL rules, /rally plays to 25 with
 * a 15-point decider.
 *
 * A PVL set to 15 goes to the first team to reach 15, and a two-point lead
 * is needed only after 14-14. Super Point and Super Serve rallies are worth
 * two, so before deuce a set can end at 16 (14 plus a 2-point rally) or at
 * 15-14 (13-14 plus one). In deuce, a 2-point rally from a one-point lead
 * ends it three clear (16-15 to 18-15), and the referee can close a deuce
 * on a 2-point rally one clear (the official 21-20). A set to 25 keeps the
 * plain two-point rule, and judges every score from 25 up, so 25-24 is open.
 */
function isFinishedSet(a: number, b: number): boolean {
  const won = Math.max(a, b);
  const lost = Math.min(a, b);
  const lead = won - lost;
  const pvl15 = won < 25 && (lost <= 13 ? won === 15 || won === 16 : lead >= 1 && lead <= 3);
  const to25 = won === 25 ? lost <= 23 : won > 25 && lead === 2;
  return pvl15 || to25;
}

/**
 * Why these set scores cannot be saved, one sentence per problem, or an empty
 * list when they can. `sets` are the editor's non-blank rows in set order.
 */
export function setScoreProblems(sets: MatchSet[], totalSets: number): string[] {
  const problems: string[] = [];
  if (sets.some((s, i) => s.setNo !== i + 1)) {
    problems.push("Sets have to run consecutively from set 1 — fill the gap before saving.");
  }
  const need = matchTarget(totalSets);
  let home = 0;
  let away = 0;
  for (const s of sets) {
    const score = `Set ${s.setNo} (${s.homePoints}–${s.awayPoints})`;
    if (home >= need || away >= need) {
      problems.push(`Set ${s.setNo} comes after the match was already decided ${home}–${away} on sets.`);
    } else if (s.homePoints === s.awayPoints) {
      problems.push(`${score} is level. A set cannot finish level.`);
    } else if (!isFinishedSet(s.homePoints, s.awayPoints)) {
      problems.push(
        `${score} is not a finished score. A set ends at 15 (16 after a Super Point or Super Serve, deuce from 14-14), or at 25 with a two-point lead.`,
      );
    } else if (s.homePoints > s.awayPoints) {
      home++;
    } else {
      away++;
    }
  }
  return problems;
}

/** Sets each side won. A level set (an unplayed 0–0) counts for nobody. */
export function setsWon(sets: MatchSet[]): { home: number; away: number } {
  let home = 0;
  let away = 0;
  for (const s of sets) {
    if (s.homePoints > s.awayPoints) home++;
    else if (s.awayPoints > s.homePoints) away++;
  }
  return { home, away };
}

/** The decided set with the smallest winning margin (the earliest on a tie), or null. */
export function closestSet(sets: MatchSet[]): MatchSet | null {
  let best: MatchSet | null = null;
  for (const s of sets) {
    const margin = Math.abs(s.homePoints - s.awayPoints);
    if (margin === 0) continue;
    if (!best || margin < Math.abs(best.homePoints - best.awayPoints)) best = s;
  }
  return best;
}
