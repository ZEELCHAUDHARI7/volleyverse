/**
 * Season-analytics counting rules.
 * Run: node --experimental-strip-types src/lib/analytics/general.test.mjs
 * (general.ts has only a type-only import, so type-stripping loads it directly.)
 * No test framework — tiny asserts, zero deps. Presentation lives in console-ui.mjs.
 */
import assert from "node:assert/strict";
import { createRunner } from "../console-ui.mjs";
import {
  hasRecordedPlay,
  headToHead,
  isDecided,
  outcomeFor,
  seasonSummary,
  setTally,
  teamMatches,
  teamRecord,
  winnerOnSets,
  decidedWinner,
} from "./general.ts";
import { standings } from "../metrics.ts";

const qa = createRunner({
  title: "VOLLEYTICS QA AGENT",
  subtitle: "Season Analytics Counting Rules",
  file: "src/lib/analytics/general.test.mjs",
});
const t = (name, fn) => qa.test(name, fn);

const HOME = "home";
const AWAY = "away";

/** A match with whatever shape the test needs. */
const match = (over) => ({
  id: "m",
  tournamentId: "t",
  groupId: null,
  matchNo: null,
  dateISO: "2026-08-01",
  time: null,
  venueId: null,
  courtId: null,
  homeTeamId: HOME,
  awayTeamId: AWAY,
  status: "live",
  totalSets: 5,
  published: false,
  winnerTeamId: null,
  officials: [],
  setScores: [],
  rosters: [],
  ...over,
});

const set = (setNo, homePoints, awayPoints) => ({ setNo, homePoints, awayPoints });

// =====================================================================
qa.suite("What counts as a match worth analysing");

t("a match counts once a set score exists, whatever its status says", () => {
  assert.equal(hasRecordedPlay(match({ setScores: [] })), false);
  assert.equal(hasRecordedPlay(match({ setScores: [set(1, 25, 20)] })), true);
  // The regression: completed, but nothing was ever banked.
  assert.equal(
    hasRecordedPlay(match({ status: "completed", setScores: [] })),
    false,
  );
});

t("only a completed match is decided — the Dashboard, standings and analytics agree", () => {
  // M17: Season analytics called a live 1-0 and a scheduled 2-0 "won" while the
  // Dashboard still showed them as Live and Scheduled.
  assert.equal(isDecided(match({ setScores: [set(1, 25, 20)] })), false);
  assert.equal(
    isDecided(match({ setScores: [set(1, 25, 20), set(2, 25, 18), set(3, 25, 22)] })),
    false, // 3-0 on paper, but nobody has ended it
  );
  assert.equal(
    isDecided(match({ status: "scheduled", totalSets: 3, setScores: [set(1, 25, 20), set(2, 25, 18)] })),
    false,
  );
  assert.equal(
    isDecided(match({ status: "completed", totalSets: 3, setScores: [set(1, 25, 20), set(2, 25, 18)] })),
    true,
  );
});

t("ending a match settles it even mid-set, and no play settles nothing", () => {
  assert.equal(isDecided(match({ status: "completed", setScores: [set(1, 25, 20)] })), true);
  assert.equal(isDecided(match({ status: "completed", setScores: [] })), false);
  assert.equal(isDecided(match({ setScores: [] })), false);
});

t("a match has a winner only once it is completed", () => {
  const live = match({ setScores: [set(1, 25, 20), set(2, 25, 18), set(3, 25, 22)] });
  assert.equal(outcomeFor(live, HOME), null);
  assert.equal(decidedWinner(live), null);
  // Completed with no stored winner: the side ahead on sets, as everywhere else.
  const done = match({ status: "completed", setScores: live.setScores });
  assert.equal(outcomeFor(done, HOME), "W");
  assert.equal(outcomeFor(done, AWAY), "L");
  assert.equal(decidedWinner(done), HOME);
  // A stored winner wins over the tally, as standings read it.
  assert.equal(decidedWinner(match({ status: "completed", winnerTeamId: AWAY, setScores: live.setScores })), AWAY);
  // Completed and level: decided, but nobody won.
  assert.equal(decidedWinner(match({ status: "completed", setScores: [set(1, 25, 20), set(2, 20, 25)] })), null);
});

// =====================================================================
qa.suite("The blank-analytics regression");

t("a completed match with no set scores counts nowhere — not just somewhere", () => {
  // This is the exact state that produced teams in the rankings above
  // "Matches Played: 0": teamMatches counted it, seasonSummary did not.
  const broken = [match({ id: "b", status: "completed", setScores: [] })];
  assert.equal(teamMatches(broken, HOME).length, 0);
  assert.equal(seasonSummary(broken).matchesPlayed, 0);
  assert.equal(teamRecord(broken, HOME).played, 0);
});

t("a season of in-progress matches is no longer invisible", () => {
  const live = [
    match({ id: "a", setScores: [set(1, 25, 20), set(2, 22, 25)] }),
    match({ id: "b", setScores: [set(1, 25, 19)] }),
  ];
  const s = seasonSummary(live);
  assert.equal(s.matchesPlayed, 2);
  assert.equal(s.totalSets, 3);
  assert.equal(s.totalPoints, 25 + 20 + 22 + 25 + 25 + 19);
  assert.equal(s.inProgress, 2); // and it says so
});

t("shape-of-result counts wait for the result", () => {
  // 2-0 in a best-of-five is not a sweep yet; 3-0 is.
  const partial = [match({ setScores: [set(1, 25, 20), set(2, 25, 18)] })];
  assert.equal(seasonSummary(partial).sweeps, 0);
  assert.equal(seasonSummary(partial).closestMatchId, null);
  const notEnded = [
    match({ setScores: [set(1, 25, 20), set(2, 25, 18), set(3, 25, 22)] }),
  ];
  assert.equal(seasonSummary(notEnded).sweeps, 0);
  assert.equal(seasonSummary(notEnded).inProgress, 1);
  const swept = [
    match({ status: "completed", setScores: [set(1, 25, 20), set(2, 25, 18), set(3, 25, 22)] }),
  ];
  assert.equal(seasonSummary(swept).sweeps, 1);
  assert.equal(seasonSummary(swept).inProgress, 0);
  // A five-setter only counts when the fifth set is in.
  const five = [
    match({
      status: "completed",
      setScores: [set(1, 25, 20), set(2, 20, 25), set(3, 25, 20), set(4, 20, 25), set(5, 15, 12)],
    }),
  ];
  assert.equal(seasonSummary(five).fiveSetters, 1);
});

// =====================================================================
qa.suite("Records stay honest");

t("points accrue from a live match; wins and form do not", () => {
  const live = [match({ setScores: [set(1, 25, 20), set(2, 18, 25)] })];
  const rec = teamRecord(live, HOME);
  assert.equal(rec.pointsFor, 43); // 25 + 18
  assert.equal(rec.pointsAgainst, 45); // 20 + 25
  assert.equal(rec.setsWon, 1);
  assert.equal(rec.setsLost, 1);
  assert.equal(rec.played, 0); // undecided — nothing to bank
  assert.equal(rec.won, 0);
  assert.equal(rec.winPct, 0);
  assert.deepEqual(rec.form, []);
});

t("a decided match banks the win exactly once", () => {
  const done = [
    match({
      totalSets: 3,
      status: "completed",
      winnerTeamId: HOME,
      setScores: [set(1, 25, 20), set(2, 25, 18)],
    }),
  ];
  const rec = teamRecord(done, HOME);
  assert.equal(rec.played, 1);
  assert.equal(rec.won, 1);
  assert.equal(rec.winPct, 100);
  assert.deepEqual(rec.form, ["W"]);
  assert.equal(rec.home.won, 1);
  assert.equal(teamRecord(done, AWAY).lost, 1);
});

t("win % is not diluted by matches still being played", () => {
  const mixed = [
    match({ id: "done", totalSets: 3, status: "completed", winnerTeamId: HOME, setScores: [set(1, 25, 20), set(2, 25, 18)] }),
    match({ id: "live", setScores: [set(1, 25, 20)] }),
  ];
  const rec = teamRecord(mixed, HOME);
  assert.equal(rec.played, 1);
  assert.equal(rec.winPct, 100); // NOT 50 — the live match is not a loss
  assert.equal(rec.setsWon, 3); // 2 from the finished match + the live one
});

t("head-to-head never reads '1 played, 0-0'", () => {
  const live = [match({ setScores: [set(1, 25, 20)] })];
  const h = headToHead(live, HOME, AWAY);
  assert.equal(h.played, 0); // undecided
  assert.equal(h.aSets, 1); // sets still shown
  assert.equal(h.bSets, 0);
  assert.equal(h.aWins, 0);
  assert.equal(h.matches.length, 1); // and the match is listed
});

t("setTally is unchanged — drawn sets count for neither side", () => {
  assert.deepEqual(setTally(match({ setScores: [set(1, 25, 20), set(2, 20, 20)] })), {
    home: 1,
    away: 0,
  });
});

// =====================================================================
qa.suite("Correcting set scores");

t("correcting set 2 hands the match to the side now ahead on sets", () => {
  // The report's case: the stored winner was the away side before the fix to set 2.
  const corrected = match({
    status: "completed",
    winnerTeamId: AWAY,
    setScores: [set(1, 20, 25), set(2, 25, 23), set(3, 25, 18)],
  });
  assert.equal(winnerOnSets(corrected), HOME);
});

t("level on sets after a correction means no winner", () => {
  const level = match({ status: "completed", winnerTeamId: HOME, setScores: [set(1, 25, 20), set(2, 20, 25)] });
  assert.equal(winnerOnSets(level), null);
});

t("a drawn set counts for neither side", () => {
  const m = match({ status: "completed", setScores: [set(1, 25, 20), set(2, 20, 20)] });
  assert.equal(winnerOnSets(m), HOME);
});

t("removing every set score leaves no winner", () => {
  assert.equal(winnerOnSets(match({ status: "completed", winnerTeamId: HOME, setScores: [] })), null);
});

// =====================================================================
qa.suite("The league table, ranked the way PVL ranks it");

/** A finished match between two teams, from its set scores. */
const result = (id, homeTeamId, awayTeamId, sets) => {
  const m = match({ id, homeTeamId, awayTeamId, status: "completed", published: true, setScores: sets });
  return { ...m, winnerTeamId: winnerOnSets(m) };
};
const order = (rows) => rows.map((r) => r.teamId);
const above = (rows, a, b) => order(rows).indexOf(a) < order(rows).indexOf(b);

t("level on points, the better set difference ranks higher", () => {
  // Season 5 after match 10: Kolkata (0-3 in sets, difference -3) is above
  // Telugu (2-6, difference -4) on the official table. A set ratio puts
  // Telugu first (2/6 beats 0/3).
  const rows = standings([
    result("m3", "TBH", "DT", [set(1, 15, 13), set(2, 11, 15), set(3, 12, 15), set(4, 13, 15)]),
    result("m5", "BT", "KT", [set(1, 15, 9), set(2, 15, 11), set(3, 15, 13)]),
    result("m7", "TBH", "KBS", [set(1, 21, 19), set(2, 15, 17), set(3, 10, 15), set(4, 12, 15)]),
  ]);
  const kt = rows.find((r) => r.teamId === "KT");
  const tbh = rows.find((r) => r.teamId === "TBH");
  assert.equal(kt.points, 0);
  assert.equal(tbh.points, 0);
  assert.ok(above(rows, "KT", "TBH"), order(rows).join(" "));
});

t("level on points and set difference, the better point difference ranks higher", () => {
  // Both won 3-1. A: +10 (95-85, ratio 1.12). B: +9 (55-46, ratio 1.20).
  const rows = standings([
    result("a", "A", "X", [set(1, 25, 20), set(2, 25, 20), set(3, 20, 25), set(4, 25, 20)]),
    result("b", "B", "Y", [set(1, 15, 10), set(2, 15, 11), set(3, 10, 15), set(4, 15, 10)]),
  ]);
  assert.ok(above(rows, "A", "B"), order(rows).join(" "));
});

t("more wins is not a tie-break: set difference, then point difference, decide", () => {
  // Both on 3 points and -3 in sets. W won once, lost twice 0-3 (points -15).
  // L lost three close 2-3s (points -6), so L ranks higher.
  const close = [set(1, 15, 13), set(2, 15, 13), set(3, 13, 15), set(4, 13, 15), set(5, 13, 15)];
  const rows = standings([
    result("w1", "W", "O1", [set(1, 15, 10), set(2, 15, 10), set(3, 15, 10)]),
    result("w2", "W", "O2", [set(1, 10, 15), set(2, 10, 15), set(3, 10, 15)]),
    result("w3", "W", "O3", [set(1, 10, 15), set(2, 10, 15), set(3, 10, 15)]),
    result("l1", "L", "O4", close),
    result("l2", "L", "O5", close),
    result("l3", "L", "O6", close),
  ]);
  const w = rows.find((r) => r.teamId === "W");
  const l = rows.find((r) => r.teamId === "L");
  assert.equal(w.points, 3);
  assert.equal(l.points, 3);
  assert.ok(above(rows, "L", "W"), order(rows).join(" "));
});

qa.finish();
