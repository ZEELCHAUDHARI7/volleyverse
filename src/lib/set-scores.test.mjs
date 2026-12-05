/**
 * Which saved set scores a correction deletes. Run: node --experimental-strip-types src/lib/set-scores.test.mjs
 * No test framework — tiny asserts, zero deps. Presentation lives in console-ui.mjs.
 */
import assert from "node:assert/strict";
import { createRunner } from "./console-ui.mjs";
import { closestSet, removedSets, setScoreProblems, setsWon } from "./set-scores.ts";
import { PVL_2026_FIXTURES } from "./seed/pvl-2026.ts";

const qa = createRunner({
  title: "VOLLEYTICS QA AGENT",
  subtitle: "Set Score Correction Suite",
  file: "src/lib/set-scores.test.mjs",
});
const t = (name, fn) => qa.test(name, fn);

const set = (setNo, homePoints, awayPoints) => ({ setNo, homePoints, awayPoints });
const saved = [set(1, 25, 20), set(2, 23, 25), set(3, 25, 18)];

t("clearing every box deletes every saved set", () => {
  assert.deepEqual(removedSets(saved, []), saved);
});

t("clearing the last set deletes just that set", () => {
  assert.deepEqual(removedSets(saved, saved.slice(0, 2)), [set(3, 25, 18)]);
});

t("changing a score deletes nothing", () => {
  assert.deepEqual(removedSets(saved, [set(1, 25, 20), set(2, 25, 23), set(3, 25, 18)]), []);
});

t("adding a set to a match with none deletes nothing", () => {
  assert.deepEqual(removedSets([], [set(1, 25, 20)]), []);
});

qa.suite("Scores a set can finish on");

t("a set at 5–3 is not finished, and the editor says which set", () => {
  // The report: the editor accepted 5–3.
  const problems = setScoreProblems([set(1, 5, 3)], 3);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^Set 1 \(5–3\)/);
});

t("sets won at 15 or at 25, two clear, are finished", () => {
  // /spikes plays every set to 15; /rally plays to 25 with a 15-point decider.
  assert.deepEqual(setScoreProblems([set(1, 15, 13), set(2, 25, 23), set(3, 15, 0)], 5), []);
});

t("extra points end two clear", () => {
  assert.deepEqual(setScoreProblems([set(1, 17, 15), set(2, 27, 25)], 5), []);
});

t("past 25, a set ends the moment one side is two clear", () => {
  assert.equal(setScoreProblems([set(1, 26, 20)], 3).length, 1);
});

t("a one-point lead has not finished a set", () => {
  assert.equal(setScoreProblems([set(1, 25, 24)], 3).length, 1);
});

t("a level set is reported once, as level", () => {
  const problems = setScoreProblems([set(1, 15, 15)], 3);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /level/);
});

t("no set follows the one that decided the match", () => {
  // The report: a third set was accepted after a 2–0 result.
  const problems = setScoreProblems([set(1, 15, 10), set(2, 15, 12), set(3, 15, 5)], 3);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^Set 3 .*2–0/);
});

t("a best-of-five is decided at three sets", () => {
  const three = [set(1, 25, 20), set(2, 25, 20), set(3, 25, 20)];
  assert.deepEqual(setScoreProblems(three, 5), []);
  assert.equal(setScoreProblems([...three, set(4, 25, 20)], 5).length, 1);
});

t("a gap in the sets is reported", () => {
  const problems = setScoreProblems([set(1, 15, 10), set(3, 15, 10)], 3);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /consecutively/);
});

t("no sets at all is not a score problem", () => {
  // Deleting every set goes through its own question instead.
  assert.deepEqual(setScoreProblems([], 3), []);
});

qa.suite("PVL sets to 15: Super Point and Super Serve rallies count double");

t("every official PVL Season 5 result so far can be saved", () => {
  // The review page refused real PVL finals such as 8-16 and 21-20.
  const played = PVL_2026_FIXTURES.filter((f) => f.sets);
  assert.ok(played.length >= 8);
  for (const f of played) {
    const sets = f.sets.map(([h, a], i) => set(i + 1, h, a));
    assert.deepEqual(setScoreProblems(sets, 5), [], `match ${f.no}`);
  }
});

t("15-14 is finished: a 2-point rally from 13-14 reaches 15 first", () => {
  assert.deepEqual(setScoreProblems([set(1, 15, 14)], 3), []);
});

t("16 is finished before deuce: a 2-point rally from 14", () => {
  assert.deepEqual(setScoreProblems([set(1, 16, 13), set(2, 8, 16)], 3), []);
});

t("before deuce a set to 15 cannot run past 16", () => {
  assert.equal(setScoreProblems([set(1, 17, 13)], 3).length, 1);
});

t("in a 14-14 deuce, a lead of three can finish a set but four cannot", () => {
  // 16-15, then a 2-point rally: 18-15. A two-point lead already ends it.
  assert.deepEqual(setScoreProblems([set(1, 18, 15)], 3), []);
  assert.equal(setScoreProblems([set(1, 19, 15)], 3).length, 1);
});

t("sets to 25 keep the two-point rule", () => {
  assert.equal(setScoreProblems([set(1, 25, 24)], 3).length, 1);
  assert.equal(setScoreProblems([set(1, 26, 23)], 3).length, 1);
});

// =====================================================================
qa.suite("A result read from its set scores");

// PVL Season 5, match 8: Telugu Black Hawks 1–3 Kochi Blue Spikers.
const m8 = [set(1, 21, 19), set(2, 15, 17), set(3, 10, 15), set(4, 12, 15)];

t("sets won are counted for each side", () => {
  assert.deepEqual(setsWon(m8), { home: 1, away: 3 });
});

t("a level or unplayed set counts for nobody", () => {
  assert.deepEqual(setsWon([set(1, 0, 0), set(2, 15, 10)]), { home: 1, away: 0 });
  assert.deepEqual(setsWon([]), { home: 0, away: 0 });
});

t("the closest set is the smallest winning margin", () => {
  // 21–19 and 15–17 are both two-point sets: the earlier one is named.
  assert.deepEqual(closestSet(m8), set(1, 21, 19));
});

t("no closest set without a decided set", () => {
  assert.equal(closestSet([]), null);
  assert.equal(closestSet([set(1, 0, 0)]), null);
});

qa.finish();
