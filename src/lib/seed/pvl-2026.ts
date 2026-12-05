/**
 * Prime Volleyball League, Season 5 (2026) — the official squads and group
 * fixtures, played entirely in Ahmedabad, 30 Nov – 23 Dec 2026.
 *
 * Like `pvl-2025.ts` and `u21-guardians-trophy.ts`, this lives outside the
 * core platform on purpose: the product is reusable by any league and this is
 * one dataset it can load, from the "Load PVL Season 5" card in League Setup.
 *
 * SOURCE: the league's own public JSON feed, which its website renders from —
 * https://primevolleyballleague.com/api/public/teams?season=5 and
 * https://primevolleyballleague.com/api/public/fixtures. Squads, coaches and
 * fixtures were snapshotted on 2026-12-03; results were re-pulled on
 * 2026-12-05. Wikipedia (48 matches, "Super 5") and Sportskeeda (1 Oct squads)
 * are stale and are not used.
 *
 * DATA-FIDELITY RULES (nothing is invented):
 *  - Every player has the official shirt number, nationality and role. The
 *    role maps to a position: Setter → S, Attacker → OH, Universal → U,
 *    Blocker / Middle Blocker → MB, Libero → L. Universal stays `U` rather
 *    than `OPP` (the site captions these "Opposite Hitter"), as in the 2025
 *    seed, because the league's own role field says Universal.
 *  - Names are verbatim, including single names ("Amit") and diacritics
 *    ("Kristers Dardzāns").
 *  - No captains: the feed names none. Height, photo and logo are null.
 *  - Telugu Black Hawks has no city in the feed. It is set to Hyderabad — a
 *    stated assumption, editable in League Setup. Every other city is official.
 *  - `founded` is the year of the franchise's first PVL season in the feed
 *    (Season 1 = 2022 … Season 5 = 2026).
 *  - No honours: `insert("teams")` does not write `team_honours` on Supabase,
 *    so honours set here would exist in local mode only.
 *  - Results are the official final set scores, `[home, away]`, stored as
 *    published. PVL's Super Point counts double, so sets like 8–16 and 21–20
 *    are legal and nothing is checked against FIVB deuce rules.
 *  - The official per-match team stats are NOT loaded. Statistics only ever
 *    come from stat events; these results carry set scores and nothing more.
 *  - Semi-finals (21 Dec) and the final (23 Dec) are not loaded: their teams
 *    are not known yet. Add them from the console.
 */

import type { DataProvider, SyncStatus } from "../repository";
import type { Player, Team } from "../types";

/** Competition chain the loader creates. Also used to find it on re-run. */
export const PVL26_LEAGUE_NAME = "Prime Volleyball League";
export const PVL26_SEASON_NAME = "Season 5";
export const PVL26_TOURNAMENT_NAME = "PVL Season 5";
export const PVL26_VENUE_NAME = "Ahmedabad";
export const PVL26_START = "2026-11-30";
export const PVL26_END = "2026-12-23";

export type Pvl26Pool = "A" | "B";
export type Pvl26Code = "AD" | "BT" | "CB" | "CH" | "DT" | "GG" | "KB" | "KT" | "MM" | "TBH";

type Pvl26Player = Omit<Player, "id" | "teamId">;

export interface Pvl26Team {
  code: Pvl26Code;
  pool: Pvl26Pool;
  team: Omit<Team, "id">;
  headCoach: string;
  assistantCoaches: string[];
  players: Pvl26Player[];
}

export interface Pvl26Fixture {
  no: number;
  /** yyyy-mm-dd, local (IST). */
  date: string;
  /** HH:mm, local (IST). */
  time: string;
  home: Pvl26Code;
  away: Pvl26Code;
  /** Official final set scores, `[home, away]`. Absent = not played yet. */
  sets?: [number, number][];
}

function p(
  jerseyNo: number,
  fullName: string,
  position: "S" | "OH" | "U" | "MB" | "L",
  nationality = "India",
): Pvl26Player {
  return {
    fullName,
    jerseyNo,
    position,
    heightCm: null,
    nationality,
    photoUrl: null,
    isCaptain: false, // the official feed names no captains
    isReserve: false,
  };
}

function team(
  code: Pvl26Code,
  pool: Pvl26Pool,
  name: string,
  city: string,
  founded: number,
  headCoach: string,
  assistantCoaches: string[],
  players: Pvl26Player[],
): Pvl26Team {
  return {
    code,
    pool,
    team: { name, shortName: code, logoUrl: null, city, founded, honours: [] },
    headCoach,
    assistantCoaches,
    players,
  };
}

function f(
  no: number,
  date: string,
  time: string,
  home: Pvl26Code,
  away: Pvl26Code,
  sets?: [number, number][],
): Pvl26Fixture {
  return sets ? { no, date, time, home, away, sets } : { no, date, time, home, away };
}

/** The ten Season 5 squads, Pool A then Pool B, players by shirt number. */
export const PVL_2026_TEAMS: Pvl26Team[] = [
  team("AD", "A", "Ahmedabad Defenders", "Ahmedabad", 2022, "Dragan Bonic", ["Chinmay Shukla"], [
    p(1, "Akhin GS", "MB"),
    p(7, "Shabad Gautam", "L"),
    p(8, "Muhammad Nihal CK", "U"),
    p(9, "Ayush Chaudhary", "L"),
    p(10, "Nandhagopal S", "OH"),
    p(11, "Shiva Chandel", "OH"),
    p(12, "Dhruv Chaudhari", "MB"),
    p(13, "Jehan Malek", "S"),
    p(15, "S V Guru Prasanth", "U"),
    p(16, "Muthusamy Appavu", "S"),
    p(18, "Muhammed Iqbal T N", "MB"),
    p(20, "Mehdi Jafarvand Mameh Del", "MB", "Iran"),
    p(21, "Luvi Febrian Nugraha", "OH", "Indonesia"),
    p(22, "Fahri Septian Putratama", "OH", "Indonesia"),
  ]),
  team("BT", "A", "Bengaluru Torpedoes", "Bengaluru", 2022, "David Lee", ["Hamraj Singh Virk"], [
    p(1, "Matthew A. West", "S", "USA"),
    p(3, "Akhilan K", "S"),
    p(4, "Ibin Jose", "U"),
    p(5, "Joel Benjamin J", "OH"),
    p(7, "Sethu TR", "OH"),
    p(8, "Brandon Rattray", "U", "USA"),
    p(9, "Nitin Minhas", "MB"),
    p(10, "Naji Ahmed", "L"),
    p(11, "Athul KP", "OH"),
    p(13, "Tom Heptinstall", "OH", "Australia"),
    p(14, "Muhammed Fawaz M", "MB"),
    p(15, "Mujeeb MC", "MB"),
    p(17, "Jishnu PV", "MB"),
    p(20, "Midhunkumar B", "L"),
  ]),
  team("CH", "A", "Calicut Heroes", "Kozhikode", 2022, "P Sivabalan", ["Vijesh Govindan", "Ahamed Faiz P A"], [
    p(1, "Sarthak Singh Jadon", "U"),
    p(2, "Kabilan M", "S"),
    p(3, "Sujith", "MB"),
    p(4, "Sivanesan V", "MB"),
    p(6, "Anu James", "OH"),
    p(7, "Mahendra Dhurwe", "OH"),
    p(8, "Brett Walsh", "S", "Canada"),
    p(9, "Santhosh", "OH"),
    p(10, "Emil Tolly Joseph", "MB"),
    p(13, "Anoop A", "L"),
    p(17, "Manikandan", "L"),
    p(18, "Abdul Jaleel T", "MB"),
    p(22, "Brayan Francisco Valle Garcia", "U", "Cuba"),
    p(91, "Steven Marshall", "OH", "Canada"),
  ]),
  team("CB", "A", "Chennai Blitz", "Chennai", 2022, "Harun Ahamed", ["Dinesh T", "Selvaprabhu"], [
    p(1, "Vignesh S", "MB"),
    p(2, "Surendran", "L"),
    p(3, "Anvar", "MB"),
    p(5, "Mohammed Zamrud", "OH"),
    p(6, "Nanjil Surya", "S"),
    p(7, "Shon T John", "OH"),
    p(8, "Soham More", "OH"),
    p(9, "Tanguy Vianney", "MB", "France"),
    p(10, "Srinath S", "U"),
    p(11, "Leandro Jose", "MB", "Colombia"),
    p(12, "Jerome Vinith", "U"),
    p(13, "Srikanth", "L"),
    p(14, "Mihajlo Stankovic", "OH", "Serbia"),
    p(15, "Kunal Das", "S"),
  ]),
  team("MM", "A", "Mumbai Meteors", "Mumbai", 2023, "Abhijit Bhattacharya", ["Anuvir Singh Saroha", "Vivek Kamalakshan"], [
    p(1, "Naveen Kumar J", "L"),
    p(2, "Amit", "OH"),
    p(3, "Manpreet Singh", "S"),
    p(4, "Shubham Yadav", "MB"),
    p(5, "Nabeel N", "L"),
    p(6, "Karthik A", "MB"),
    p(7, "Sahil", "OH"),
    p(8, "Petter Alstad Ostvik", "MB", "Norway"),
    p(9, "Atvars Ozolins", "OH", "Latvia"),
    p(11, "Mritunjoy Mahanta", "OH"),
    p(12, "Amal James Varghese", "MB"),
    p(13, "Dheeraj Bhatia", "OH"),
    p(14, "Kristers Dardzāns", "U", "Latvia"),
    p(15, "Dhilipkumar M", "U"),
    p(17, "Om Vasant Lad", "S"),
  ]),
  team("DT", "B", "Delhi Toofans", "New Delhi", 2024, "Fabio Menta", ["V V Jayakumar", "Midhun M"], [
    p(1, "Lal Sujan MV", "S"),
    p(2, "Anand K", "L"),
    p(4, "Aljo Sabu", "L"),
    p(5, "Willian Alejandro Bermudez Narvaez", "U", "Colombia"),
    p(7, "Sheik Numan", "OH"),
    p(9, "George Anthony", "OH"),
    p(10, "James Wier", "MB", "Australia"),
    p(11, "Muhammed Jasim", "MB"),
    p(14, "Deepak Kumar M", "U"),
    p(15, "Arshak Sinan", "MB"),
    p(16, "Pravin P", "MB"),
    p(17, "Abhishek Rajeev", "U"),
    p(18, "Muhammed Shamil OK", "S"),
    p(19, "Amadou Laye Samb", "OH", "Serbia"),
  ]),
  team("GG", "B", "Goa Guardians", "Panaji", 2025, "Borja Gonzalez Vicente", ["Viral Shah"], [
    p(2, "Aravindhan S", "S"),
    p(4, "Soumya Pareek", "OH"),
    p(5, "Jibin Sebastian", "U"),
    p(9, "Nato Dickinson", "OH", "USA"),
    p(10, "Arunprasath M", "MB"),
    p(11, "Soorya Santosh", "L"),
    p(13, "Srajan Shetty", "MB"),
    p(14, "LM Manoj", "MB"),
    p(15, "Shibin TS", "L"),
    p(16, "Jayraj Chavda", "S"),
    p(17, "Reda Haikal", "U", "Egypt"),
    p(18, "Kartik Sharma", "OH"),
    p(21, "Visakh", "OH"),
    p(77, "Shunichiro Sato", "MB", "Japan"),
  ]),
  team("KB", "B", "Kochi Blue Spikers", "Kochi", 2022, "Size Vardhan", ["Varghese VJ", "Lionel Bonnaure"], [
    p(1, "Amal K Thomas", "L"),
    p(2, "Hemanth P", "OH"),
    p(3, "Sourav KP", "S"),
    p(5, "Christoph Marks", "U", "Germany"),
    p(6, "N Vikraman", "OH"),
    p(7, "Magloire Mayaula Nzeza", "MB", "Congo (DRC)"),
    p(9, "Naveed Khan", "OH"),
    p(10, "Bibin Binoy", "MB"),
    p(11, "Shameemudheen", "MB"),
    p(13, "Marko Kostovic", "S", "Serbia"),
    p(14, "Arshad KS", "MB"),
    p(15, "Adarsh K", "L"),
    p(17, "Nagesh", "U"),
    p(18, "Vignesh Raj", "OH"),
  ]),
  team("KT", "B", "Kolkata Thunderbolts", "Kolkata", 2022, "Hasse Ensio Mattila", ["Jagadeesh N", "Ujwal Suvarna"], [
    p(3, "Venu Chikkanna", "L"),
    p(4, "Krzysztof Rejno", "MB", "Poland"),
    p(5, "Rahul K", "OH"),
    p(6, "Pankaj Sharma", "OH"),
    p(7, "Akshay KR", "L"),
    p(8, "Chetan Raju Balbudhe", "U"),
    p(9, "Lars Kristian Ekeland", "OH", "Norway"),
    p(11, "Ashwal Rai", "MB"),
    p(12, "Samuli Ville Mikael Kaislasalo", "U", "Finland"),
    p(13, "Janshad U", "S"),
    p(15, "Jithin N", "S"),
    p(16, "Jasjodh Singh", "MB"),
    p(17, "Sharan KP", "OH"),
    p(19, "Prince Koundal", "MB"),
  ]),
  team("TBH", "B", "Telugu Black Hawks", "Hyderabad", 2026, "Ariel Jorge Garcia", ["Naveen Raja Jacob M"], [
    p(1, "Mouhsin P A", "S"),
    p(2, "Hernan Federico Pereyra", "U", "Argentina"),
    p(4, "Deepak", "OH"),
    p(5, "Robin Varughese", "MB"),
    p(6, "Hari Prasad BS", "L"),
    p(7, "John Joseph E J", "MB"),
    p(8, "Deepu Venugopal M", "L"),
    p(9, "Mettu Velangin Siril Reddy", "MB"),
    p(10, "Kokkiligadda Lucky Ananth", "OH"),
    p(14, "Namith M N", "MB"),
    p(15, "Kaila Vishnu Vardhan Babu", "U"),
    p(17, "Munish Venkatesan", "S"),
    p(19, "Hector Alexis Cruz Cepin", "OH", "Dominican Republic"),
    p(25, "Arshdeep Singh Dosanjh", "S", "Australia"),
  ]),
];

/** The 35 group-stage fixtures, official numbering; home = first-listed. */
export const PVL_2026_FIXTURES: Pvl26Fixture[] = [
  f(1, "2026-11-30", "18:30", "AD", "CB", [[5, 15], [11, 15], [15, 10], [19, 21]]),
  f(2, "2026-12-01", "18:30", "GG", "KB", [[15, 12], [9, 15], [8, 16], [15, 13], [15, 13]]),
  f(3, "2026-12-01", "20:30", "TBH", "DT", [[8, 15], [12, 15], [15, 13], [17, 19]]),
  f(4, "2026-12-02", "18:30", "AD", "CH", [[15, 13], [10, 15], [15, 11], [15, 12]]),
  f(5, "2026-12-03", "18:30", "BT", "KT", [[21, 20], [15, 8], [15, 11]]),
  f(6, "2026-12-03", "20:30", "MM", "DT", [[10, 15], [15, 13], [18, 16], [15, 12]]),
  f(7, "2026-12-04", "18:30", "TBH", "KB", [[21, 19], [15, 17], [10, 15], [12, 15]]),
  f(8, "2026-12-04", "20:30", "CH", "CB", [[15, 8], [15, 17], [11, 15], [17, 15], [15, 10]]),
  f(9, "2026-12-05", "18:30", "DT", "GG"),
  f(10, "2026-12-05", "20:30", "BT", "MM"),
  f(11, "2026-12-06", "18:30", "CH", "TBH"),
  f(12, "2026-12-06", "20:30", "AD", "KB"),
  f(13, "2026-12-07", "18:30", "DT", "KT"),
  f(14, "2026-12-07", "20:30", "CB", "MM"),
  f(15, "2026-12-08", "18:30", "GG", "TBH"),
  f(16, "2026-12-08", "20:30", "BT", "AD"),
  f(17, "2026-12-09", "18:30", "CH", "KT"),
  f(18, "2026-12-10", "18:30", "AD", "MM"),
  f(19, "2026-12-10", "20:30", "KB", "DT"),
  f(20, "2026-12-11", "18:30", "GG", "CB"),
  f(21, "2026-12-11", "20:30", "CH", "BT"),
  f(22, "2026-12-12", "18:30", "TBH", "MM"),
  f(23, "2026-12-12", "20:30", "KB", "KT"),
  f(24, "2026-12-13", "18:30", "DT", "CB"),
  f(25, "2026-12-13", "20:30", "GG", "AD"),
  f(26, "2026-12-14", "18:30", "MM", "CH"),
  f(27, "2026-12-14", "20:30", "TBH", "BT"),
  f(28, "2026-12-15", "18:30", "KT", "GG"),
  f(29, "2026-12-16", "18:30", "BT", "DT"),
  f(30, "2026-12-16", "20:30", "CB", "KB"),
  f(31, "2026-12-17", "18:30", "KT", "TBH"),
  f(32, "2026-12-18", "18:30", "MM", "GG"),
  f(33, "2026-12-18", "20:30", "KB", "CH"),
  f(34, "2026-12-19", "18:30", "CB", "BT"),
  f(35, "2026-12-19", "20:30", "KT", "AD"),
];

// ---------------------------------------------------------------------
// Loader
// ---------------------------------------------------------------------

/**
 * The slice of the repository the loader writes through. A real provider
 * satisfies it, and so does a plain test double over a `Db` document.
 * There is no `remove` here on purpose: this loader never deletes. Old data
 * is cleared beforehand by `scripts/wipe-competition-data.sql`.
 */
export type Pvl26Target = Pick<
  DataProvider,
  "db" | "insert" | "createMatch" | "setSetScores" | "completeMatch" | "setPublished"
>;

export interface Pvl26SeedResult {
  status: "loaded" | "already-loaded" | "blocked";
  /** Existing team names that clash with Season 5 teams (status "blocked"). */
  blockedBy: string[];
  teamsAdded: number;
  playersAdded: number;
  staffAdded: number;
  fixturesAdded: number;
  resultsAdded: number;
}

const sameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

function nothingAdded(
  status: Pvl26SeedResult["status"],
  blockedBy: string[] = [],
): Pvl26SeedResult {
  return {
    status,
    blockedBy,
    teamsAdded: 0,
    playersAdded: 0,
    staffAdded: 0,
    fixturesAdded: 0,
    resultsAdded: 0,
  };
}

/**
 * Create Prime Volleyball League Season 5 through the repository: league,
 * season, venue, tournament with Pool A and Pool B, the ten squads with
 * their coaches, then the 35 group fixtures, publishing the results already
 * played.
 *
 * It adds nothing when:
 *  - the league already exists (a second click, or a reload and click), or
 *  - any existing team shares a name with a Season 5 team. That means the
 *    clean-up script has not been run, and loading would put a second
 *    "Goa Guardians" next to the old one, so the clashing names are returned
 *    instead.
 *
 * Ids are read from what `insert` and `createMatch` return, never from
 * `store.db`: the local provider applies writes after a re-render, so
 * `store.db` is stale until the handler returns. Every team and player is
 * written before the first match, so the Supabase write queue never sends a
 * match that points at a team it has not sent yet.
 */
export function loadPvl2026(store: Pvl26Target): Pvl26SeedResult {
  if (store.db.leagues.some((l) => sameName(l.name, PVL26_LEAGUE_NAME))) {
    return nothingAdded("already-loaded");
  }

  const clashes = store.db.teams
    .filter((t) => PVL_2026_TEAMS.some((s) => sameName(s.team.name, t.name)))
    .map((t) => t.name);
  if (clashes.length > 0) return nothingAdded("blocked", clashes);

  // --- Competition chain ---
  const league = store.insert("leagues", {
    name: PVL26_LEAGUE_NAME,
    logoUrl: null,
    status: "active",
  });
  const season = store.insert("seasons", {
    leagueId: league.id,
    name: PVL26_SEASON_NAME,
    startDate: PVL26_START,
    endDate: PVL26_END,
    status: "active",
  });
  // The feed names the host city but no arena, so the venue is the city.
  const venue = store.insert("venues", {
    name: PVL26_VENUE_NAME,
    address: null,
    city: PVL26_VENUE_NAME,
    capacity: null,
    mapUrl: null,
  });
  const tournament = store.insert("tournaments", {
    seasonId: season.id,
    divisionId: null,
    name: PVL26_TOURNAMENT_NAME,
    logoUrl: null,
    organizer: null,
    venueId: venue.id,
    startDate: PVL26_START,
    endDate: PVL26_END,
    format: "GROUPS_KNOCKOUT",
    status: "active",
  });
  const groupOf: Record<Pvl26Pool, string> = {
    A: store.insert("groups", { tournamentId: tournament.id, name: "Pool A" }).id,
    B: store.insert("groups", { tournamentId: tournament.id, name: "Pool B" }).id,
  };

  // --- Squads: every team and player before the first match ---
  const teamIdOf = {} as Record<Pvl26Code, string>;
  const poolOf = {} as Record<Pvl26Code, Pvl26Pool>;
  let playersAdded = 0;
  let staffAdded = 0;
  for (const s of PVL_2026_TEAMS) {
    const team = store.insert("teams", { ...s.team, honours: [] });
    teamIdOf[s.code] = team.id;
    poolOf[s.code] = s.pool;
    for (const pl of s.players) {
      store.insert("players", { ...pl, teamId: team.id });
      playersAdded++;
    }
    store.insert("staff", { teamId: team.id, name: s.headCoach, role: "HEAD_COACH" });
    staffAdded++;
    for (const name of s.assistantCoaches) {
      store.insert("staff", { teamId: team.id, name, role: "ASSISTANT_COACH" });
      staffAdded++;
    }
  }

  // --- Fixtures, then the results already played ---
  let resultsAdded = 0;
  for (const fx of PVL_2026_FIXTURES) {
    const homeTeamId = teamIdOf[fx.home];
    const awayTeamId = teamIdOf[fx.away];
    const match = store.createMatch({
      tournamentId: tournament.id,
      groupId: poolOf[fx.home] === poolOf[fx.away] ? groupOf[poolOf[fx.home]] : null,
      matchNo: fx.no,
      dateISO: fx.date,
      time: fx.time,
      venueId: venue.id,
      courtId: null,
      homeTeamId,
      awayTeamId,
      totalSets: 5,
      officials: [],
      rosters: [],
    });
    if (!fx.sets) continue;

    const setScores = fx.sets.map(([homePoints, awayPoints], i) => ({
      setNo: i + 1,
      homePoints,
      awayPoints,
    }));
    const homeSets = setScores.filter((s) => s.homePoints > s.awayPoints).length;
    store.setSetScores(match.id, setScores);
    store.completeMatch(match.id, homeSets === 3 ? homeTeamId : awayTeamId);
    store.setPublished(match.id, true);
    resultsAdded++;
  }

  return {
    status: "loaded",
    blockedBy: [],
    teamsAdded: PVL_2026_TEAMS.length,
    playersAdded,
    staffAdded,
    fixturesAdded: PVL_2026_FIXTURES.length,
    resultsAdded,
  };
}

/**
 * Why the load can't run right now, or null when it can.
 *
 * Only a settled store is safe to check: in local mode, or synced with
 * Supabase. While connecting or offline, the first read may not have
 * arrived, so "no Season 5 league" could just be an empty snapshot and a
 * click would queue a second copy of the season. While syncing, an earlier
 * load (or any other change) is still uploading.
 */
export function pvl26LoadBlockedReason(status: SyncStatus): string | null {
  switch (status) {
    case "local":
    case "synced":
      return null;
    case "connecting":
      return "Connecting to the database — the button unlocks once the header reads Synced.";
    case "syncing":
      return "Saving changes to the database — the button unlocks once the header reads Synced.";
    case "offline":
      return "You're offline. Reconnect, and wait for the header to read Synced.";
    case "error":
      return "The database refused a change. Deal with the error banner first.";
  }
}

/**
 * What to tell the admin after a load: the card reports "Loaded" as soon as
 * the writes are queued, but on Supabase about 400 of them then upload one at
 * a time. Leaving the page early stops the upload, so say so. Null in local
 * mode, where there is no database to wait for.
 */
export function pvl26SaveNote(
  status: SyncStatus,
): { tone: "info" | "ok" | "err"; text: string } | null {
  switch (status) {
    case "local":
      return null;
    case "connecting":
    case "syncing":
      return {
        tone: "info",
        text: "Saving to the database — keep this page open until the header reads Synced.",
      };
    case "offline":
      return {
        tone: "info",
        text: "Offline — the season is saved in this browser and uploads when you reconnect. Keep this page open.",
      };
    case "synced":
      return { tone: "ok", text: "Saved to the database." };
    case "error":
      return {
        tone: "err",
        text: "The database refused part of the load — see the error banner before anything else.",
      };
  }
}
