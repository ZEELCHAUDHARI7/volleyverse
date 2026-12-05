/**
 * What the home page shows. Run: node --experimental-strip-types src/lib/home.test.mjs
 * No test framework — tiny asserts, zero deps. Presentation lives in console-ui.mjs.
 */
import assert from "node:assert/strict";
import { createRunner } from "./console-ui.mjs";
import {
  dayLabel,
  groupByDay,
  instagramEmbedUrl,
  latestResults,
  localDateISO,
  tilesWithData,
  upcomingFixtures,
} from "./home.ts";

const qa = createRunner({
  title: "VOLLEYTICS QA AGENT",
  subtitle: "Home Page Suite",
  file: "src/lib/home.test.mjs",
});
const t = (name, fn) => qa.test(name, fn);

const fx = (id, dateISO, time, status = "scheduled") => ({ id, dateISO, time, status });
// 5 Dec 2026, 17:00 local: match 9 (18:30) and match 10 (20:30) are still to come.
const now = new Date(2026, 11, 5, 17, 0).getTime();

qa.suite("Upcoming fixtures");

t("only scheduled fixtures still to kick off, soonest first", () => {
  const list = upcomingFixtures(
    [
      fx("m11", "2026-12-06", "18:30"),
      fx("m10", "2026-12-05", "20:30"),
      fx("m8", "2026-12-04", "20:30", "completed"),
      fx("m9", "2026-12-05", "18:30"),
      fx("old", "2026-12-04", "18:30"), // left "scheduled" from yesterday
      fx("live", "2026-12-05", "16:00", "live"),
    ],
    now,
  );
  assert.deepEqual(list.map((m) => m.id), ["m9", "m10", "m11"]);
});

t("equal kick-offs keep a stable order", () => {
  const list = upcomingFixtures([fx("b", "2026-12-06", "18:30"), fx("a", "2026-12-06", "18:30")], now);
  assert.deepEqual(list.map((m) => m.id), ["a", "b"]);
});

t("a fixture with no time counts as an 18:00 start", () => {
  assert.deepEqual(upcomingFixtures([fx("m", "2026-12-05", null)], now).map((m) => m.id), ["m"]);
  assert.deepEqual(upcomingFixtures([fx("m", "2026-12-05", null)], new Date(2026, 11, 5, 18, 1).getTime()), []);
});

qa.suite("Dates a fan reads");

t("today's local date, not the UTC one", () => {
  // 00:30 on 6 Dec in India is still 5 Dec in UTC.
  assert.equal(localDateISO(new Date(2026, 11, 6, 0, 30).getTime()), "2026-12-06");
});

t("yesterday, today and tomorrow by name, other days by weekday and date", () => {
  assert.equal(dayLabel("2026-12-05", "2026-12-05"), "Today");
  assert.equal(dayLabel("2026-12-06", "2026-12-05"), "Tomorrow");
  assert.equal(dayLabel("2026-12-04", "2026-12-05"), "Yesterday"); // a result from last night
  assert.equal(dayLabel("2026-12-03", "2026-12-05"), "Thu 3 Dec");
  assert.equal(dayLabel("2026-12-08", "2026-12-05"), "Tue 8 Dec");
  assert.equal(dayLabel("2027-01-01", "2026-12-31"), "Tomorrow");
  assert.equal(dayLabel("2027-01-02", "2026-12-31"), "Sat 2 Jan");
});

t("fixtures are grouped by day, in order", () => {
  const groups = groupByDay(
    [fx("m9", "2026-12-05", "18:30"), fx("m10", "2026-12-05", "20:30"), fx("m11", "2026-12-06", "18:30")],
    "2026-12-05",
  );
  assert.deepEqual(
    groups.map((g) => [g.label, g.items.map((m) => m.id)]),
    [["Today", ["m9", "m10"]], ["Tomorrow", ["m11"]]],
  );
});

qa.suite("Season numbers");

t("a number with no data yet is left out", () => {
  // Report: a big "0" for service aces, before any match was scored live.
  const tiles = [
    { label: "Teams", n: 10 },
    { label: "Matches played", n: 8 },
    { label: "Service aces", n: 0 },
  ];
  assert.deepEqual(tilesWithData(tiles).map((x) => x.label), ["Teams", "Matches played"]);
});

qa.suite("Instagram posts");

t("a post or reel link becomes its embed address", () => {
  assert.equal(
    instagramEmbedUrl("https://www.instagram.com/p/DAbc123_-x/"),
    "https://www.instagram.com/p/DAbc123_-x/embed",
  );
  assert.equal(
    instagramEmbedUrl("https://instagram.com/reel/C9xYz?igsh=abc"),
    "https://www.instagram.com/reel/C9xYz/embed",
  );
  assert.equal(
    instagramEmbedUrl("https://www.instagram.com/primevolleyballleague/p/DAbc123/"),
    "https://www.instagram.com/p/DAbc123/embed",
  );
});

t("anything that is not an Instagram post is refused", () => {
  for (const url of [
    "https://evil.example/p/DAbc123/",
    "https://www.instagram.com.evil.example/p/DAbc123/",
    "javascript:alert(1)",
    "https://www.instagram.com/primevolleyballleague/",
    "http://www.instagram.com/p/DAbc123/",
    "not a url",
  ]) {
    assert.equal(instagramEmbedUrl(url), null, url);
  }
});

qa.suite("Latest results");

t("newest first, by kick-off time within a day", () => {
  // Matches 7 (18:30) and 8 (20:30) were both played on 4 December.
  const list = latestResults([
    { id: "m6", matchNo: 6, dateISO: "2026-12-03", time: "20:30" },
    { id: "m7", matchNo: 7, dateISO: "2026-12-04", time: "18:30" },
    { id: "m8", matchNo: 8, dateISO: "2026-12-04", time: "20:30" },
  ]);
  assert.deepEqual(list.map((m) => m.id), ["m8", "m7", "m6"]);
});

t("same kick-off falls back to the higher match number", () => {
  const list = latestResults([
    { id: "a", matchNo: 3, dateISO: "2026-12-04", time: null },
    { id: "b", matchNo: 4, dateISO: "2026-12-04", time: null },
  ]);
  assert.deepEqual(list.map((m) => m.id), ["b", "a"]);
});

qa.finish();
