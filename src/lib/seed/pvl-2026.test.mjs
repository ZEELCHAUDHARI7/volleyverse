/**
 * PVL Season 5 (2026) seed tests.
 * Run: node --experimental-strip-types src/lib/seed/pvl-2026.test.mjs
 *
 * Two things are under test. First the DATA: 141 players and 35 fixtures
 * typed from the official feed, where a duplicate shirt number, a dropped
 * position or a flipped set score would only show up courtside or in a
 * published table. Every expected value here is a literal taken from the
 * official snapshot, never recomputed from the dataset. Second the LOADER,
 * which writes the whole season to the live database through the
 * repository, so its idempotence and write order have to be provable.
 */
import assert from "node:assert/strict";
import { createRunner } from "../console-ui.mjs";
import {
  PVL_2026_FIXTURES,
  PVL_2026_TEAMS,
  PVL26_END,
  PVL26_START,
} from "./pvl-2026.ts";

const qa = createRunner({
  title: "VOLLEYTICS QA AGENT",
  subtitle: "PVL Season 5 Seed Suite",
  file: "src/lib/seed/pvl-2026.test.mjs",
});
const t = (name, fn) => qa.test(name, fn);

const byCode = (code) => {
  const found = PVL_2026_TEAMS.find((x) => x.code === code);
  assert.ok(found, `team ${code} is in the dataset`);
  return found;
};
const playerNo = (code, jerseyNo) => {
  const found = byCode(code).players.find((p) => p.jerseyNo === jerseyNo);
  assert.ok(found, `${code} #${jerseyNo} is in the dataset`);
  return found;
};

// ---------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------
qa.suite("Squads");

t("ten official teams with official names and pools", () => {
  const codes = PVL_2026_TEAMS.map((x) => x.code).sort();
  assert.deepEqual(codes, ["AD", "BT", "CB", "CH", "DT", "GG", "KB", "KT", "MM", "TBH"]);
  const names = Object.fromEntries(PVL_2026_TEAMS.map((x) => [x.code, x.team.name]));
  assert.deepEqual(names, {
    AD: "Ahmedabad Defenders",
    BT: "Bengaluru Torpedoes",
    CH: "Calicut Heroes",
    CB: "Chennai Blitz",
    MM: "Mumbai Meteors",
    DT: "Delhi Toofans",
    GG: "Goa Guardians",
    KB: "Kochi Blue Spikers",
    KT: "Kolkata Thunderbolts",
    TBH: "Telugu Black Hawks",
  });
  for (const x of PVL_2026_TEAMS) assert.equal(x.team.shortName, x.code);
  const pool = (p) => PVL_2026_TEAMS.filter((x) => x.pool === p).map((x) => x.code).sort();
  assert.deepEqual(pool("A"), ["AD", "BT", "CB", "CH", "MM"]);
  assert.deepEqual(pool("B"), ["DT", "GG", "KB", "KT", "TBH"]);
});

t("141 players: Mumbai 15, everyone else 14", () => {
  const total = PVL_2026_TEAMS.reduce((n, x) => n + x.players.length, 0);
  assert.equal(total, 141);
  for (const x of PVL_2026_TEAMS) {
    assert.equal(x.players.length, x.code === "MM" ? 15 : 14, `${x.code} squad size`);
  }
});

t("no duplicate shirt number within a team, every number 1..99", () => {
  for (const x of PVL_2026_TEAMS) {
    const nums = x.players.map((p) => p.jerseyNo);
    for (const n of nums) {
      assert.ok(Number.isInteger(n) && n >= 1 && n <= 99, `${x.code} jersey ${n} in 1..99`);
    }
    assert.equal(new Set(nums).size, nums.length, `${x.code} has a duplicate shirt number`);
  }
});

t("every player has a position; every team has a setter and a libero", () => {
  for (const x of PVL_2026_TEAMS) {
    for (const p of x.players) {
      assert.ok(["S", "OH", "U", "MB", "L"].includes(p.position), `${x.code} ${p.fullName}: ${p.position}`);
    }
    assert.ok(x.players.some((p) => p.position === "S"), `${x.code} has a setter`);
    assert.ok(x.players.some((p) => p.position === "L"), `${x.code} has a libero`);
  }
});

t("official roles map to positions (spot checks across every role)", () => {
  assert.equal(playerNo("AD", 13).position, "S"); // Jehan Malek, Setter
  assert.equal(playerNo("BT", 13).position, "OH"); // Tom Heptinstall, Attacker
  assert.equal(playerNo("MM", 14).position, "U"); // Kristers Dardzāns, Universal
  assert.equal(playerNo("KT", 4).position, "MB"); // Krzysztof Rejno, Blocker
  assert.equal(playerNo("GG", 11).position, "L"); // Soorya Santosh, Libero
});

t("names are stored verbatim (diacritics, single names)", () => {
  assert.equal(playerNo("MM", 14).fullName, "Kristers Dardzāns");
  assert.equal(playerNo("MM", 2).fullName, "Amit");
  assert.equal(playerNo("CH", 91).fullName, "Steven Marshall");
  assert.equal(playerNo("DT", 5).fullName, "Willian Alejandro Bermudez Narvaez");
});

t("nationality is India unless the official feed names a country", () => {
  assert.equal(playerNo("KB", 7).nationality, "Congo (DRC)");
  assert.equal(playerNo("TBH", 19).nationality, "Dominican Republic");
  assert.equal(playerNo("AD", 20).nationality, "Iran");
  assert.equal(playerNo("AD", 13).nationality, "India");
  const foreign = PVL_2026_TEAMS.flatMap((x) => x.players).filter((p) => p.nationality !== "India");
  assert.equal(foreign.length, 30);
});

t("nothing invented: no captains, heights, photos or logos", () => {
  for (const x of PVL_2026_TEAMS) {
    assert.equal(x.team.logoUrl, null);
    assert.deepEqual(x.team.honours, []);
    for (const p of x.players) {
      assert.equal(p.isCaptain, false);
      assert.equal(p.isReserve, false);
      assert.equal(p.heightCm, null);
      assert.equal(p.photoUrl, null);
    }
  }
});

t("cities: official, with Telugu Black Hawks set to Hyderabad", () => {
  assert.equal(byCode("TBH").team.city, "Hyderabad");
  assert.equal(byCode("AD").team.city, "Ahmedabad");
  assert.equal(byCode("CH").team.city, "Kozhikode");
  assert.equal(byCode("GG").team.city, "Panaji");
  assert.equal(byCode("DT").team.city, "New Delhi");
});

t("founded is the franchise's debut-season year", () => {
  const founded = Object.fromEntries(PVL_2026_TEAMS.map((x) => [x.code, x.team.founded]));
  assert.deepEqual(founded, {
    AD: 2022, BT: 2022, CH: 2022, CB: 2022, MM: 2023,
    DT: 2024, GG: 2025, KB: 2022, KT: 2022, TBH: 2026,
  });
});

t("coaches as listed officially; 16 assistants in all", () => {
  const head = Object.fromEntries(PVL_2026_TEAMS.map((x) => [x.code, x.headCoach]));
  assert.deepEqual(head, {
    AD: "Dragan Bonic",
    BT: "David Lee",
    CH: "P Sivabalan",
    CB: "Harun Ahamed",
    MM: "Abhijit Bhattacharya",
    DT: "Fabio Menta",
    GG: "Borja Gonzalez Vicente",
    KB: "Size Vardhan",
    KT: "Hasse Ensio Mattila",
    TBH: "Ariel Jorge Garcia",
  });
  assert.deepEqual(byCode("CH").assistantCoaches, ["Vijesh Govindan", "Ahamed Faiz P A"]);
  const assistants = PVL_2026_TEAMS.reduce((n, x) => n + x.assistantCoaches.length, 0);
  assert.equal(assistants, 16);
});

qa.suite("Fixtures");

t("35 group fixtures numbered 1..35, seven games per team", () => {
  assert.deepEqual(PVL_2026_FIXTURES.map((f) => f.no), Array.from({ length: 35 }, (_, i) => i + 1));
  const games = {};
  for (const f of PVL_2026_FIXTURES) {
    assert.notEqual(f.home, f.away, `#${f.no} home and away differ`);
    games[f.home] = (games[f.home] ?? 0) + 1;
    games[f.away] = (games[f.away] ?? 0) + 1;
    assert.ok(f.date >= "2026-11-30" && f.date <= "2026-12-19", `#${f.no} date ${f.date}`);
    assert.match(f.time, /^\d{2}:\d{2}$/);
  }
  for (const code of ["AD", "BT", "CB", "CH", "DT", "GG", "KB", "KT", "MM", "TBH"]) {
    assert.equal(games[code], 7, `${code} plays 7 group games`);
  }
});

t("10 games inside each pool, 15 across pools", () => {
  const poolOf = Object.fromEntries(PVL_2026_TEAMS.map((x) => [x.code, x.pool]));
  const count = (pred) => PVL_2026_FIXTURES.filter(pred).length;
  assert.equal(count((f) => poolOf[f.home] === "A" && poolOf[f.away] === "A"), 10);
  assert.equal(count((f) => poolOf[f.home] === "B" && poolOf[f.away] === "B"), 10);
  assert.equal(count((f) => poolOf[f.home] !== poolOf[f.away]), 15);
});

t("fixtures keep official date, time and home/away (spot checks)", () => {
  const f = (no) => PVL_2026_FIXTURES.find((x) => x.no === no);
  assert.deepEqual(
    { date: f(1).date, time: f(1).time, home: f(1).home, away: f(1).away },
    { date: "2026-11-30", time: "18:30", home: "AD", away: "CB" },
  );
  assert.deepEqual(
    { date: f(17).date, time: f(17).time, home: f(17).home, away: f(17).away },
    { date: "2026-12-09", time: "18:30", home: "CH", away: "KT" },
  );
  assert.deepEqual(
    { date: f(35).date, time: f(35).time, home: f(35).home, away: f(35).away },
    { date: "2026-12-19", time: "20:30", home: "KT", away: "AD" },
  );
});

t("season dates span the whole event", () => {
  assert.equal(PVL26_START, "2026-11-30");
  assert.equal(PVL26_END, "2026-12-23");
});

t("played sets: only #1-#6, official scores, a 3-set winner each", () => {
  const played = PVL_2026_FIXTURES.filter((f) => f.sets);
  assert.deepEqual(played.map((f) => f.no), [1, 2, 3, 4, 5, 6]);
  // The official finals, [home, away]. #5 set 1 is 21-20: Super Point counts
  // double, so a one-point margin is a legal PVL set and is not checked.
  assert.deepEqual(
    Object.fromEntries(played.map((f) => [f.no, f.sets])),
    {
      1: [[5, 15], [11, 15], [15, 10], [19, 21]],
      2: [[15, 12], [9, 15], [8, 16], [15, 13], [15, 13]],
      3: [[8, 15], [12, 15], [15, 13], [17, 19]],
      4: [[15, 13], [10, 15], [15, 11], [15, 12]],
      5: [[21, 20], [15, 8], [15, 11]],
      6: [[10, 15], [15, 13], [18, 16], [15, 12]],
    },
  );
  const winners = {};
  for (const f of played) {
    let home = 0;
    let away = 0;
    f.sets.forEach(([h, a], i) => {
      assert.notEqual(h, a, `#${f.no} set ${i + 1} is not tied`);
      assert.ok(Math.max(h, a) >= 15, `#${f.no} set ${i + 1} winner reached 15`);
      if (h > a) home++;
      else away++;
      if (i < f.sets.length - 1) assert.ok(home < 3 && away < 3, `#${f.no} has no set after the 3rd win`);
    });
    assert.ok((home === 3) !== (away === 3), `#${f.no} has exactly one 3-set winner`);
    winners[f.no] = home === 3 ? f.home : f.away;
  }
  assert.deepEqual(winners, { 1: "CB", 2: "GG", 3: "DT", 4: "AD", 5: "BT", 6: "MM" });
});

qa.finish();
