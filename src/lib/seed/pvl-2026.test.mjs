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
  PVL26_LEAGUE_NAME,
  PVL26_START,
  loadPvl2026,
  pvl26LoadBlockedReason,
  pvl26SaveNote,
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

t("played sets: only #1-#8, official scores, a 3-set winner each", () => {
  const played = PVL_2026_FIXTURES.filter((f) => f.sets);
  assert.deepEqual(played.map((f) => f.no), [1, 2, 3, 4, 5, 6, 7, 8]);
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
      7: [[21, 19], [15, 17], [10, 15], [12, 15]],
      8: [[15, 8], [15, 17], [11, 15], [17, 15], [15, 10]],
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
  assert.deepEqual(winners, { 1: "CB", 2: "GG", 3: "DT", 4: "AD", 5: "BT", 6: "MM", 7: "KB", 8: "CH" });
});

// ---------------------------------------------------------------------
// Loader
// ---------------------------------------------------------------------

/**
 * Minimal DataProvider double. Writes replace arrays rather than mutating
 * them, mirroring the real providers, and every call is logged in order so
 * the write sequence the Supabase queue would see can be asserted.
 */
function fakeStore(seed = {}) {
  let n = 0;
  const calls = [];
  const db = {
    leagues: [],
    seasons: [],
    divisions: [],
    tournaments: [],
    groups: [],
    venues: [],
    courts: [],
    teams: [],
    staff: [],
    players: [],
    matches: [],
    events: [],
    ...seed,
  };
  const patch = (id, fn) => {
    db.matches = db.matches.map((m) => (m.id === id ? fn(m) : m));
  };
  return {
    db,
    calls,
    insert(collection, row) {
      calls.push(["insert", collection]);
      const withId = { ...row, id: `${collection}_${++n}` };
      db[collection] = [...db[collection], withId];
      return withId;
    },
    createMatch(m) {
      calls.push(["createMatch"]);
      const match = {
        ...m,
        id: `matches_${++n}`,
        status: "scheduled",
        published: false,
        winnerTeamId: null,
        setScores: [],
      };
      db.matches = [...db.matches, match];
      return match;
    },
    setSetScores(id, sets) {
      calls.push(["setSetScores"]);
      patch(id, (m) => ({ ...m, setScores: [...sets] }));
    },
    completeMatch(id, winnerTeamId) {
      calls.push(["completeMatch"]);
      patch(id, (m) => ({ ...m, status: "completed", winnerTeamId }));
    },
    setPublished(id, published) {
      calls.push(["setPublished"]);
      patch(id, (m) => ({ ...m, published }));
    },
  };
}

const teamId = (store, name) => {
  const found = store.db.teams.find((x) => x.name === name);
  assert.ok(found, `${name} was loaded`);
  return found.id;
};

qa.suite("Loader");

t("loads the full season into an empty store", () => {
  const store = fakeStore();
  const out = loadPvl2026(store);
  assert.equal(out.status, "loaded");
  assert.deepEqual(out.blockedBy, []);

  assert.equal(store.db.leagues.length, 1);
  assert.equal(store.db.leagues[0].name, "Prime Volleyball League");
  assert.equal(store.db.leagues[0].status, "active");

  assert.equal(store.db.seasons.length, 1);
  const season = store.db.seasons[0];
  assert.deepEqual(
    { leagueId: season.leagueId, name: season.name, startDate: season.startDate, endDate: season.endDate, status: season.status },
    { leagueId: store.db.leagues[0].id, name: "Season 5", startDate: "2026-11-30", endDate: "2026-12-23", status: "active" },
  );

  assert.equal(store.db.venues.length, 1);
  const venue = store.db.venues[0];
  assert.deepEqual(
    { name: venue.name, city: venue.city, address: venue.address, capacity: venue.capacity, mapUrl: venue.mapUrl },
    { name: "Ahmedabad", city: "Ahmedabad", address: null, capacity: null, mapUrl: null },
  );

  assert.equal(store.db.tournaments.length, 1);
  const tour = store.db.tournaments[0];
  assert.deepEqual(
    {
      seasonId: tour.seasonId, name: tour.name, format: tour.format, status: tour.status,
      venueId: tour.venueId, startDate: tour.startDate, endDate: tour.endDate,
    },
    {
      seasonId: season.id, name: "PVL Season 5", format: "GROUPS_KNOCKOUT", status: "active",
      venueId: venue.id, startDate: "2026-11-30", endDate: "2026-12-23",
    },
  );

  assert.deepEqual(store.db.groups.map((g) => g.name).sort(), ["Pool A", "Pool B"]);
  for (const g of store.db.groups) assert.equal(g.tournamentId, tour.id);

  assert.equal(store.db.teams.length, 10);
  assert.equal(store.db.players.length, 141);
  assert.equal(store.db.staff.length, 26);
  assert.equal(store.db.staff.filter((s) => s.role === "HEAD_COACH").length, 10);
  assert.equal(store.db.staff.filter((s) => s.role === "ASSISTANT_COACH").length, 16);
  assert.equal(store.db.matches.length, 35);

  assert.deepEqual(
    {
      teamsAdded: out.teamsAdded, playersAdded: out.playersAdded, staffAdded: out.staffAdded,
      fixturesAdded: out.fixturesAdded, resultsAdded: out.resultsAdded,
    },
    { teamsAdded: 10, playersAdded: 141, staffAdded: 26, fixturesAdded: 35, resultsAdded: 8 },
  );
});

t("players and coaches land on their own team", () => {
  const store = fakeStore();
  loadPvl2026(store);
  const mm = teamId(store, "Mumbai Meteors");
  const mmPlayers = store.db.players.filter((p) => p.teamId === mm);
  assert.equal(mmPlayers.length, 15);
  const kristers = store.db.players.find((p) => p.fullName === "Kristers Dardzāns");
  assert.deepEqual(
    { teamId: kristers.teamId, jerseyNo: kristers.jerseyNo, position: kristers.position, nationality: kristers.nationality },
    { teamId: mm, jerseyNo: 14, position: "U", nationality: "Latvia" },
  );
  const ch = teamId(store, "Calicut Heroes");
  const chStaff = store.db.staff.filter((s) => s.teamId === ch).map((s) => [s.role, s.name]);
  assert.deepEqual(chStaff, [
    ["HEAD_COACH", "P Sivabalan"],
    ["ASSISTANT_COACH", "Vijesh Govindan"],
    ["ASSISTANT_COACH", "Ahamed Faiz P A"],
  ]);
  const tbh = store.db.teams.find((x) => x.name === "Telugu Black Hawks");
  assert.deepEqual(
    { shortName: tbh.shortName, city: tbh.city, founded: tbh.founded, logoUrl: tbh.logoUrl },
    { shortName: "TBH", city: "Hyderabad", founded: 2026, logoUrl: null },
  );
});

t("fixtures carry number, date, time, venue and best-of-5", () => {
  const store = fakeStore();
  loadPvl2026(store);
  const venueId = store.db.venues[0].id;
  const tourId = store.db.tournaments[0].id;
  assert.deepEqual(
    store.db.matches.map((m) => m.matchNo),
    Array.from({ length: 35 }, (_, i) => i + 1),
  );
  for (const m of store.db.matches) {
    assert.equal(m.venueId, venueId);
    assert.equal(m.tournamentId, tourId);
    assert.equal(m.totalSets, 5);
    assert.equal(m.courtId, null);
    assert.deepEqual(m.officials, []);
    assert.deepEqual(m.rosters, []);
  }
  const m17 = store.db.matches.find((m) => m.matchNo === 17);
  assert.deepEqual(
    { dateISO: m17.dateISO, time: m17.time, homeTeamId: m17.homeTeamId, awayTeamId: m17.awayTeamId },
    {
      dateISO: "2026-12-09", time: "18:30",
      homeTeamId: teamId(store, "Calicut Heroes"), awayTeamId: teamId(store, "Kolkata Thunderbolts"),
    },
  );
});

t("pools: within-pool fixtures get the pool, cross-pool get null", () => {
  const store = fakeStore();
  loadPvl2026(store);
  const poolA = store.db.groups.find((g) => g.name === "Pool A").id;
  const poolB = store.db.groups.find((g) => g.name === "Pool B").id;
  assert.equal(store.db.matches.filter((m) => m.groupId === poolA).length, 10);
  assert.equal(store.db.matches.filter((m) => m.groupId === poolB).length, 10);
  assert.equal(store.db.matches.filter((m) => m.groupId === null).length, 15);
  // #1 AD-CB is Pool A; #2 GG-KB is Pool B; #5 BT-KT crosses pools.
  const byNo = (no) => store.db.matches.find((m) => m.matchNo === no);
  assert.equal(byNo(1).groupId, poolA);
  assert.equal(byNo(2).groupId, poolB);
  assert.equal(byNo(5).groupId, null);
});

t("played results keep official home/away orientation", () => {
  const store = fakeStore();
  const out = loadPvl2026(store);
  const m1 = store.db.matches.find((m) => m.matchNo === 1);
  assert.equal(m1.homeTeamId, teamId(store, "Ahmedabad Defenders"));
  assert.deepEqual(m1.setScores, [
    { setNo: 1, homePoints: 5, awayPoints: 15 },
    { setNo: 2, homePoints: 11, awayPoints: 15 },
    { setNo: 3, homePoints: 15, awayPoints: 10 },
    { setNo: 4, homePoints: 19, awayPoints: 21 },
  ]);
  assert.equal(m1.winnerTeamId, teamId(store, "Chennai Blitz"));
  assert.equal(m1.status, "completed");
  assert.equal(m1.published, true);

  const m5 = store.db.matches.find((m) => m.matchNo === 5);
  assert.deepEqual(m5.setScores[0], { setNo: 1, homePoints: 21, awayPoints: 20 });
  assert.equal(m5.winnerTeamId, teamId(store, "Bengaluru Torpedoes"));

  const done = store.db.matches.filter((m) => m.status === "completed");
  assert.deepEqual(done.map((m) => m.matchNo), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.ok(done.every((m) => m.published));
  const open = store.db.matches.filter((m) => m.status === "scheduled");
  assert.equal(open.length, 27);
  assert.ok(open.every((m) => !m.published && m.winnerTeamId === null && m.setScores.length === 0));
  assert.equal(out.resultsAdded, 8);
});

t("teams and players are written before any match", () => {
  const store = fakeStore();
  loadPvl2026(store);
  const firstMatch = store.calls.findIndex(([method]) => method === "createMatch");
  const lastRoster = store.calls.findLastIndex(
    ([method, col]) => method === "insert" && (col === "teams" || col === "players"),
  );
  assert.ok(firstMatch > 0, "matches were created");
  assert.ok(firstMatch > lastRoster, `first createMatch (${firstMatch}) after last team/player insert (${lastRoster})`);
});

t("results are written in order: set scores, then winner, then publish", () => {
  const store = fakeStore();
  loadPvl2026(store);
  const tail = store.calls.filter(([m]) => m !== "insert" && m !== "createMatch").map(([m]) => m);
  // Three writes per played result; which results are played is pinned above.
  assert.equal(tail.length, 3 * PVL_2026_FIXTURES.filter((f) => f.sets).length);
  assert.ok(tail.length > 0);
  for (let i = 0; i < tail.length; i += 3) {
    assert.deepEqual(tail.slice(i, i + 3), ["setSetScores", "completeMatch", "setPublished"]);
  }
});

t("second run adds nothing", () => {
  const store = fakeStore();
  loadPvl2026(store);
  const before = Object.fromEntries(Object.entries(store.db).map(([k, v]) => [k, v.length]));
  const callsBefore = store.calls.length;
  const out = loadPvl2026(store);
  assert.equal(out.status, "already-loaded");
  assert.deepEqual(
    [out.teamsAdded, out.playersAdded, out.staffAdded, out.fixturesAdded, out.resultsAdded],
    [0, 0, 0, 0, 0],
  );
  const after = Object.fromEntries(Object.entries(store.db).map(([k, v]) => [k, v.length]));
  assert.deepEqual(after, before);
  assert.equal(store.calls.length, callsBefore, "no write was issued");
});

t("refuses when a same-named team exists, and writes nothing", () => {
  const store = fakeStore({
    teams: [
      { id: "t_old", name: "Goa Guardians", shortName: "GOA", logoUrl: null, city: "Goa", founded: null, honours: [] },
      { id: "t_other", name: "QA-Hawks", shortName: "QAH", logoUrl: null, city: null, founded: null, honours: [] },
    ],
  });
  const out = loadPvl2026(store);
  assert.equal(out.status, "blocked");
  assert.deepEqual(out.blockedBy, ["Goa Guardians"]);
  assert.equal(store.calls.length, 0, "no write was issued");
  assert.equal(store.db.leagues.length, 0);
  assert.equal(store.db.matches.length, 0);
  assert.equal(out.teamsAdded, 0);
});

t("same-name check ignores case and surrounding spaces", () => {
  const store = fakeStore({
    teams: [{ id: "t_old", name: "  mumbai meteors ", shortName: "MUM", logoUrl: null, city: null, founded: null, honours: [] }],
  });
  const out = loadPvl2026(store);
  assert.equal(out.status, "blocked");
  assert.deepEqual(out.blockedBy, ["  mumbai meteors "]);
  assert.equal(store.calls.length, 0);
});

t("an unrelated league or team does not block the load", () => {
  const store = fakeStore({
    leagues: [{ id: "l_old", name: "VolleyVerse League", logoUrl: null, status: "active" }],
    teams: [{ id: "t_qa", name: "QA-Falcons", shortName: "QAF", logoUrl: null, city: null, founded: null, honours: [] }],
  });
  const out = loadPvl2026(store);
  assert.equal(out.status, "loaded");
  assert.equal(store.db.leagues.length, 2);
  assert.equal(store.db.teams.length, 11);
});

t("an existing Season 5 league counts as already loaded", () => {
  const store = fakeStore({
    leagues: [{ id: "l_pvl", name: PVL26_LEAGUE_NAME, logoUrl: null, status: "active" }],
  });
  const out = loadPvl2026(store);
  assert.equal(out.status, "already-loaded");
  assert.equal(store.calls.length, 0);
});


qa.suite("Saving to the database");

t("the load runs only on a settled store: local, or synced with Supabase", () => {
  assert.equal(pvl26LoadBlockedReason("local"), null);
  assert.equal(pvl26LoadBlockedReason("synced"), null);
});

t("the load waits while the database is connecting, saving, offline or refusing", () => {
  // Connecting or offline: the first read may not have arrived, so "no
  // Season 5 league here" could be a blank snapshot, and a click would queue
  // a second copy of the season. Syncing: a load is still uploading.
  for (const s of ["connecting", "syncing", "offline", "error"]) {
    const reason = pvl26LoadBlockedReason(s);
    assert.equal(typeof reason, "string", `${s} blocks the load`);
    assert.ok(reason.length > 0);
  }
});

t("after a load, the card says whether it has reached the database", () => {
  // Local mode has no database: the "Loaded" line is the whole story.
  assert.equal(pvl26SaveNote("local"), null);
  // ~400 writes upload one at a time; leaving early strands the rest.
  for (const s of ["connecting", "syncing", "offline"]) {
    const note = pvl26SaveNote(s);
    assert.equal(note.tone, "info", s);
    assert.match(note.text, /keep this page open/i, s);
  }
  assert.equal(pvl26SaveNote("synced").tone, "ok");
  assert.equal(pvl26SaveNote("error").tone, "err");
});

qa.finish();
