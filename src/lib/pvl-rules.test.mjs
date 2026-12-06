/**
 * PVL scoring rules: Super Point, Super Serve and the end of a set to 15.
 * Run: node --experimental-strip-types src/lib/pvl-rules.test.mjs
 * No test framework — tiny asserts, zero deps. Presentation lives in console-ui.mjs.
 */
import assert from "node:assert/strict";
import { createRunner } from "./console-ui.mjs";
import {
  SUPER_POINT_MAX,
  rallyPoints,
  superPointUsed,
  superPointBlocked,
  deuceReached,
  pvlSetOver,
  canEndSetEarly,
} from "./pvl-rules.ts";
import { setScoreProblems } from "./set-scores.ts";

const qa = createRunner({
  title: "VOLLEYTICS QA AGENT",
  subtitle: "PVL Rules Suite",
  file: "src/lib/pvl-rules.test.mjs",
});
const t = (name, fn) => qa.test(name, fn);

const ev = (type, teamId, setNo, matchId = "m1") => ({
  id: `${type}-${teamId}-${setNo}`,
  matchId,
  teamId,
  playerId: "p1",
  setNo,
  type,
  ts: 1,
});

qa.suite("What a rally is worth");

t("a plain rally is worth one point", () => {
  assert.equal(rallyPoints("SPIKE_POINT", false), 1);
  assert.equal(rallyPoints("SERVE_ACE", false), 1);
});

t("a rally on a called Super Point is worth two, whoever wins it", () => {
  // The caller winning or the opponent winning: the event says who scored,
  // the call says how much.
  assert.equal(rallyPoints("SPIKE_POINT", true), 2);
  assert.equal(rallyPoints("SERVE_ERR", true), 2);
});

t("a Super Serve is worth two", () => {
  assert.equal(rallyPoints("SERVE_SUPER", false), 2);
});

t("a Super Serve on a Super Point rally is still two, not four", () => {
  assert.equal(rallyPoints("SERVE_SUPER", true), 2);
});

qa.suite("Who may call a Super Point");

const open = { score: 4, used: false, rallyStarted: false, called: false, setOver: false };

t("a team on 12 points or fewer, before the serve, may call it", () => {
  // The league's rule as the owner confirmed it on 2026-12-06: up to 12.
  assert.equal(SUPER_POINT_MAX, 12);
  assert.equal(superPointBlocked(open), null);
  assert.equal(superPointBlocked({ ...open, score: 11 }), null);
  assert.equal(superPointBlocked({ ...open, score: 12 }), null);
});

t("from 13 points on, it can no longer be called", () => {
  assert.match(superPointBlocked({ ...open, score: 13 }), /12/);
  assert.match(superPointBlocked({ ...open, score: 14 }), /12/);
});

t("once per set: a team that used it cannot call it again", () => {
  assert.match(superPointBlocked({ ...open, used: true }), /used/i);
});

t("only before the serve", () => {
  assert.match(superPointBlocked({ ...open, rallyStarted: true }), /serve/i);
});

t("one call per rally", () => {
  assert.match(superPointBlocked({ ...open, called: true }), /already/i);
});

t("not once the set is over", () => {
  assert.match(superPointBlocked({ ...open, setOver: true }), /set/i);
});

t("used is counted from this team's calls in this set of this match", () => {
  const events = [ev("SUPER_POINT", "A", 1), ev("SPIKE_POINT", "B", 2), ev("SUPER_POINT", "B", 1, "m2")];
  assert.equal(superPointUsed(events, "m1", "A", 1), true);
  assert.equal(superPointUsed(events, "m1", "A", 2), false, "a new set gives a new call");
  assert.equal(superPointUsed(events, "m1", "B", 1), false, "another match's call does not count");
});

qa.suite("When a PVL set to 15 is over");

t("first to 15, no two-point lead needed before 14-14", () => {
  assert.equal(pvlSetOver(15, 13, false), true);
  assert.equal(pvlSetOver(15, 14, false), true, "13-14 plus a 2-point rally");
  assert.equal(pvlSetOver(16, 14, false), true, "14-14 never happened: 14-13, then 14+2");
  assert.equal(pvlSetOver(14, 13, false), false);
});

t("after 14-14, it takes a two-point lead", () => {
  assert.equal(pvlSetOver(15, 14, true), false);
  assert.equal(pvlSetOver(16, 14, true), true);
  assert.equal(pvlSetOver(17, 16, true), false);
  assert.equal(pvlSetOver(18, 15, true), true, "16-15 plus a Super Serve");
});

t("14-14 counts only if the set actually stood level there", () => {
  assert.equal(deuceReached([{ us: 13, opp: 14 }, { us: 15, opp: 14 }]), false);
  assert.equal(deuceReached([{ us: 13, opp: 14 }, { us: 14, opp: 14 }, { us: 15, opp: 14 }]), true);
  assert.equal(deuceReached([]), false);
});

qa.suite("The referee closing a deuce");

t("offered when the leader has 15 or more and leads", () => {
  // The official #5 BT v KT set ended 21-20.
  assert.equal(canEndSetEarly(21, 20), true);
  assert.equal(canEndSetEarly(15, 16), true);
});

t("not offered on a level score or before 15", () => {
  assert.equal(canEndSetEarly(20, 20), false);
  assert.equal(canEndSetEarly(14, 12), false);
});

qa.suite("The scorer and the review page agree");

t("every set the scorer can end, the review page accepts", () => {
  // Walk every score a set to 15 can pass through, with rallies worth one or
  // two to either side (a lost Super Point hands the other side two at any
  // score), stopping where the scorer ends the set. Deuces are followed up to
  // 24: from 25 up the review page judges a set by the 25-point rule.
  const seen = new Set();
  const finals = [];
  const walk = (us, opp, deuce) => {
    const key = `${us}-${opp}-${deuce}`;
    if (seen.has(key) || Math.max(us, opp) > 24) return;
    seen.add(key);
    const d = deuce || (us === 14 && opp === 14);
    if (pvlSetOver(us, opp, d)) return void finals.push([us, opp]);
    if (canEndSetEarly(us, opp)) finals.push([us, opp]); // the referee's close
    for (const [a, b] of [[1, 0], [0, 1], [2, 0], [0, 2]]) walk(us + a, opp + b, d);
  };
  walk(0, 0, false);
  assert.ok(finals.length > 20, `walked ${finals.length} endings`);
  for (const [us, opp] of finals) {
    assert.deepEqual(setScoreProblems([{ setNo: 1, homePoints: us, awayPoints: opp }], 3), [], `${us}-${opp}`);
  }
});

qa.finish();
