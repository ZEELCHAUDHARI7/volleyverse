/**
 * Reading a whole table past the server's per-request row cap.
 * Run: node --experimental-strip-types src/lib/providers/read-all.test.mjs
 * No test framework — tiny asserts, zero deps. Presentation lives in console-ui.mjs.
 */
import assert from "node:assert/strict";
import { createRunner } from "../console-ui.mjs";
import { readAllRows } from "./read-all.ts";

const qa = createRunner({
  title: "VOLLEYTICS QA AGENT",
  subtitle: "Table Read Suite",
  file: "src/lib/providers/read-all.test.mjs",
});
// The runner calls a test without awaiting it, so an async failure would
// still print PASS. Await each test here, then hand the outcome over.
const t = async (name, fn) => {
  let failure = null;
  try {
    await fn();
  } catch (err) {
    failure = err;
  }
  qa.test(name, () => {
    if (failure) throw failure;
  });
};

/**
 * A stand-in for PostgREST. At most `maxRows` rows per answer, whatever was
 * asked for (Supabase's "Max rows", 1000 by default). A plain read comes
 * back in storage order, which is not id order, and with the total when
 * `sendCount`. An ordered read comes back sorted by id, after `afterId`.
 */
function fakeTable(n, { maxRows = 1000, failOnCall = 0, sendCount = true } = {}) {
  const rows = Array.from({ length: n }, (_, k) => ({ id: `r-${String(k).padStart(6, "0")}`, k }));
  // Storage order: a fixed shuffle, so "kept the database's order" is checkable.
  const stored = [...rows].sort((a, b) => ((a.k * 7919) % 104729) - ((b.k * 7919) % 104729));
  const calls = [];
  async function fetchPage(req) {
    calls.push(req);
    if (calls.length === failOnCall) {
      return { data: null, error: { message: "permission denied for table stat_events", code: "42501" }, count: null };
    }
    if (!req.ordered) {
      return { data: stored.slice(0, maxRows), error: null, count: sendCount ? n : null };
    }
    const rest = rows.filter((r) => req.afterId === null || r.id > req.afterId);
    return { data: rest.slice(0, Math.min(req.limit, maxRows)), error: null, count: null };
  }
  return { rows, stored, calls, fetchPage };
}

const ids = (rows) => rows.map((r) => r.id);
const sortedIds = (rows) => ids(rows).sort();

qa.suite("Every row comes back");

await t("a table past the 1000-row cap comes back whole", async () => {
  // The bug: one select("*") per table, silently cut at 1000 rows. Stat
  // events pass that after a handful of scored matches.
  const table = fakeTable(2500);
  const out = await readAllRows("stat_events", table.fetchPage);
  assert.equal(out.length, 2500);
  assert.equal(new Set(ids(out)).size, 2500);
  assert.deepEqual(sortedIds(out), ids(table.rows));
});

await t("a server capped below the page size still gives every row", async () => {
  // If someone lowers "Max rows" in Supabase, a short page is not the end.
  const table = fakeTable(1000, { maxRows: 300 });
  const out = await readAllRows("stat_events", table.fetchPage);
  assert.deepEqual(sortedIds(out), ids(table.rows));
});

await t("an oversized table is re-read in id order, a page at a time", async () => {
  const table = fakeTable(2500);
  await readAllRows("stat_events", table.fetchPage);
  assert.deepEqual(table.calls, [
    { ordered: false },
    { ordered: true, afterId: null, limit: 1000 },
    { ordered: true, afterId: "r-000999", limit: 1000 },
    { ordered: true, afterId: "r-001999", limit: 1000 },
  ]);
});

await t("without a total, a full first answer is treated as cut short", async () => {
  const table = fakeTable(2500, { sendCount: false });
  const out = await readAllRows("stat_events", table.fetchPage);
  assert.deepEqual(sortedIds(out), ids(table.rows));
});

qa.suite("A table under the cap is read exactly as before");

await t("one plain request, rows in the order the database gave them", async () => {
  // Lists such as the teams dropdown show rows in arrival order, so a table
  // that fits must not come back reshuffled by id.
  const table = fakeTable(141);
  const out = await readAllRows("roster_view", table.fetchPage);
  assert.deepEqual(ids(out), ids(table.stored));
  assert.deepEqual(table.calls, [{ ordered: false }]);
});

await t("exactly a full answer with a matching total is one request", async () => {
  const table = fakeTable(1000);
  await readAllRows("stat_events", table.fetchPage);
  assert.equal(table.calls.length, 1);
});

await t("an empty table is one request and no rows", async () => {
  const table = fakeTable(0);
  assert.deepEqual(await readAllRows("courts", table.fetchPage), []);
  assert.equal(table.calls.length, 1);
});

qa.suite("A refusal is never an empty or partial table");

await t("a refused read throws, naming the table and the code", async () => {
  const table = fakeTable(10, { failOnCall: 1 });
  await assert.rejects(
    readAllRows("stat_events", table.fetchPage),
    /^Error: Could not read stat_events \[42501\]: permission denied for table stat_events$/,
  );
});

await t("a refused later page throws instead of returning what came before", async () => {
  // Returning the first 1000 rows would be the original bug in a new place.
  const table = fakeTable(2500, { failOnCall: 3 });
  await assert.rejects(readAllRows("stat_events", table.fetchPage), /Could not read stat_events/);
});

await t("a server that repeats a page cannot loop forever", async () => {
  let calls = 0;
  const stuck = async () => {
    calls++;
    return { data: [{ id: "a" }, { id: "b" }], error: null, count: 10 };
  };
  await assert.rejects(readAllRows("stat_events", stuck, 2), /Could not read stat_events/);
  assert.ok(calls <= 4, `stopped after ${calls} requests`);
});

qa.finish();
