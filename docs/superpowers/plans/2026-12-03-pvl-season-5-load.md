# PVL Season 5 Load Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Load PVL Season 5" card in League Setup that creates the official Prime Volleyball League Season 5: league, season, tournament with two pools, the Ahmedabad venue, 10 teams, 141 players, 26 coaches, and 35 group fixtures, 6 of them already played (official feed re-pulled 2026-12-04).

**Architecture:** One dataset-plus-loader module, `src/lib/seed/pvl-2026.ts`, in the same style as `u21-guardians-trophy.ts`. It writes only through a narrow slice of `DataProvider`, so the same code runs on localStorage, on Supabase, and against a test double. The clean-up SQL (`scripts/wipe-competition-data.sql`, already written) is run by hand before the load; the loader itself never deletes.

**Tech Stack:** Next.js 15 / React 19 / TypeScript. Tests are plain Node scripts using `node:assert/strict` plus `createRunner` from `src/lib/console-ui.mjs`, run with `node --experimental-strip-types`.

**Spec:** `docs/superpowers/specs/2026-12-03-pvl-season-5-load-design.md`

## Global Constraints

- Data comes only from the official feed snapshot in the Appendix. No invented values: no captains, no arena name, no heights or photos, no logos.
- Telugu Black Hawks city = "Hyderabad" (stated assumption, the source gives none). Every other city is the official one.
- Position mapping from official role: Setter→`S`, Attacker→`OH`, Universal→`U`, Blocker/Middle Blocker→`MB`, Libero→`L`.
- Names are stored verbatim, including single names ("Amit") and diacritics ("Kristers Dardzāns").
- Every fixture: `totalSets: 5`, `venueId` = the Ahmedabad venue, `courtId: null`, `officials: []`, `rosters: []`, home = first-listed team.
- Set scores are official `[home, away]` pairs, stored as `{ setNo, homePoints, awayPoints }`. No FIVB deuce validation, because PVL Super Point makes 8–16 legal.
- Played fixtures → `setSetScores`, then `completeMatch(winner)`, then `setPublished(true)`. Unplayed fixtures stay `scheduled` and unpublished.
- The loader never deletes, and never adds anything when it finds the league already loaded or a same-named team.
- A new test suite only runs once it is appended to `package.json`'s `test` script.

## Review Focus

1. **Load clicked before the clean-up script, with old same-named teams still present.** Expected: nothing is written and the clashing names are reported. Test: Task 2, `refuses when a same-named team exists`.
2. **Button clicked twice, or reloaded and clicked again.** Expected: the second run adds nothing. Test: Task 2, `second run adds nothing`.
3. **Supabase write order.** A match row must never be queued before its teams. Expected: every `createMatch` call comes after the last team or player insert. Test: Task 2, `teams and players are written before any match`.
4. **Home/away flipped on set scores.** Expected: #1 Ahmedabad–Chennai stores set 1 as 5–15 and the winner is Chennai. Test: Task 2, `played results keep official home/away orientation`.
5. **Names with diacritics or one word are mangled.** Expected: stored byte-for-byte. Test: Task 1, `names are stored verbatim`.

---

### Task 1: Season 5 dataset

**Files:**
- Create: `src/lib/seed/pvl-2026.ts` (constants, types, data only in this task)
- Create: `src/lib/seed/pvl-2026.test.mjs`
- Modify: `package.json` (append `&& node --experimental-strip-types src/lib/seed/pvl-2026.test.mjs` to `test`)

**Interfaces:**
- Produces:
  ```ts
  export const PVL26_LEAGUE_NAME = "Prime Volleyball League";
  export const PVL26_SEASON_NAME = "Season 5";
  export const PVL26_TOURNAMENT_NAME = "PVL Season 5";
  export const PVL26_VENUE_NAME = "Ahmedabad";
  export const PVL26_START = "2026-11-30";
  export const PVL26_END = "2026-12-23";
  export type Pvl26Pool = "A" | "B";
  export type Pvl26Code = "AD"|"BT"|"CB"|"CH"|"DT"|"GG"|"KB"|"KT"|"MM"|"TBH";
  export interface Pvl26Team {
    code: Pvl26Code; pool: Pvl26Pool;
    team: Omit<Team, "id">;              // shortName = code, logoUrl null, honours []
    headCoach: string; assistantCoaches: string[];
    players: Omit<Player, "id" | "teamId">[]; // isCaptain false, isReserve false, heightCm/photoUrl null
  }
  export interface Pvl26Fixture {
    no: number; date: string; time: string; home: Pvl26Code; away: Pvl26Code;
    sets?: [number, number][];           // official final, [home, away]; absent = not played
  }
  export const PVL_2026_TEAMS: Pvl26Team[];
  export const PVL_2026_FIXTURES: Pvl26Fixture[];
  ```

- [ ] **Step 1: Write the failing data tests** in `pvl-2026.test.mjs` (runner header in the same style as `u21-guardians-trophy.test.mjs`):
  - `ten official teams`: codes sorted equal `["AD","BT","CB","CH","DT","GG","KB","KT","MM","TBH"]`, names equal the Appendix names, pools A = {AD,BT,CB,CH,MM}, B = {DT,GG,KB,KT,TBH}.
  - `141 players, Mumbai 15, everyone else 14`.
  - `no duplicate shirt number within a team`, and every `jerseyNo` is an integer from 1 to 99.
  - `every player has a position`: in `["S","OH","U","MB","L"]`; each team has at least 1 `S` and at least 1 `L`.
  - `names are stored verbatim`: MM contains `"Kristers Dardzāns"` (#14) and `"Amit"` (#2); CH contains `"Steven Marshall"` (#91).
  - `nationality`: `"India"` unless the Appendix gives a country; KB #7 is `"Congo (DRC)"`.
  - `Telugu Black Hawks city is Hyderabad`, AD city `"Ahmedabad"`, CH city `"Kozhikode"`.
  - `coaches`: head coaches as in the Appendix; assistant count totals 16.
  - `35 group fixtures numbered 1..35`: each team plays 7; home ≠ away; dates between `2026-11-30` and `2026-12-19`; `time` matches `/^\d{2}:\d{2}$/`; within-pool fixtures number 10 per pool, cross-pool 15.
  - `played sets are sane`: only fixtures 1–6 have `sets`. No set is tied and each set's winner has ≥15. There is no lead-by-2 check, because Super Point makes the official 21–20 in #5 legal. The match winner takes exactly 3 sets, and the last set is the third win. Winners: #1 CB, #2 GG, #3 DT, #4 AD, #5 BT, #6 MM.

- [ ] **Step 2: Run it, expect failure**
  Run: `node --experimental-strip-types src/lib/seed/pvl-2026.test.mjs`
  Expected: FAIL (module not found).

- [ ] **Step 3: Write `pvl-2026.ts` constants, types and data** from the Appendix. A header comment carries the source URL and snapshot date (2026-12-03), plus the rules above: official only, the Hyderabad assumption, Universal kept as `U`, no captains, Super Point. Use small builders `p(jersey, name, pos, nation = "India")` and `team(...)` as the U21 file does.

- [ ] **Step 4: Append the suite to `package.json` `test`, run it, expect PASS**
  Run: `node --experimental-strip-types src/lib/seed/pvl-2026.test.mjs`
  Expected: all checks pass.

- [ ] **Step 5: Commit**
  `git add src/lib/seed/pvl-2026.ts src/lib/seed/pvl-2026.test.mjs package.json docs/superpowers/specs/2026-12-03-pvl-season-5-load-design.md docs/superpowers/plans/2026-12-03-pvl-season-5-load.md scripts/wipe-competition-data.sql`
  `git commit -m "feat(seed): official PVL Season 5 dataset"`

### Task 2: The loader

**Files:**
- Modify: `src/lib/seed/pvl-2026.ts` (add the loader)
- Modify: `src/lib/seed/pvl-2026.test.mjs` (add a fake store and loader tests)

**Interfaces:**
- Consumes: Task 1 exports.
- Produces:
  ```ts
  export type Pvl26Target = Pick<DataProvider,
    "db" | "insert" | "createMatch" | "setSetScores" | "completeMatch" | "setPublished">;
  export interface Pvl26SeedResult {
    status: "loaded" | "already-loaded" | "blocked";
    blockedBy: string[];          // clashing team names when status = "blocked"
    teamsAdded: number; playersAdded: number; staffAdded: number;
    fixturesAdded: number; resultsAdded: number;
  }
  export function loadPvl2026(store: Pvl26Target): Pvl26SeedResult;
  ```

- [ ] **Step 1: Write the failing loader tests.** Extend `fakeStore()` from the U21 test with `createMatch` (status `scheduled`, `published: false`, `winnerTeamId: null`, `setScores: []`), `setSetScores`, `completeMatch` and `setPublished`. Each write replaces arrays, and every call is appended to `store.calls` as `[method, collection?]`.
  - `loads the full season into an empty store`: `status === "loaded"`. 1 league named `PVL26_LEAGUE_NAME`; 1 season (`"Season 5"`, `2026-11-30`→`2026-12-23`, `active`); 1 venue (`name` and `city` `"Ahmedabad"`, other fields null); 1 tournament (`"PVL Season 5"`, `GROUPS_KNOCKOUT`, `active`, `venueId` = venue). 2 groups named `"Pool A"` and `"Pool B"`. 10 teams, 141 players, 26 staff (10 `HEAD_COACH`, 16 `ASSISTANT_COACH`), 35 matches. Result counts match.
  - `fixtures carry number, date, time, venue and best-of-5`: match `matchNo` 1..35, every `venueId` = venue, `totalSets === 5`.
  - `pools: within-pool fixtures get the pool, cross-pool get null`: 10 matches on each group id, 15 with `groupId === null`.
  - `played results keep official home/away orientation`: `matchNo 1` has home = AD's id, `setScores[0]` equal to `{ setNo: 1, homePoints: 5, awayPoints: 15 }`, `winnerTeamId` = CB's id, `status: "completed"`, `published: true`. Exactly 6 completed and published; 29 scheduled and unpublished; `resultsAdded === 6`.
  - `teams and players are written before any match`: the index of the first `createMatch` in `calls` is greater than the last `insert` of `teams` or `players`.
  - `second run adds nothing`: run twice, then `status === "already-loaded"`, all `*Added` are 0, and the collection lengths are unchanged.
  - `refuses when a same-named team exists`: seed the store with `{ teams: [{ id: "t_old", name: "Goa Guardians", … }] }`. Then `status === "blocked"`, `blockedBy` equals `["Goa Guardians"]`, and the store has no leagues and no matches.

- [ ] **Step 2: Run, expect failure** (`loadPvl2026` is not exported).
  Run: `node --experimental-strip-types src/lib/seed/pvl-2026.test.mjs`

- [ ] **Step 3: Implement `loadPvl2026`.** Order:
  1. league exists by name → already-loaded
  2. any `PVL_2026_TEAMS` name already in `store.db.teams` (case-insensitive) → blocked
  3. insert league, season, venue, tournament, groups A/B
  4. for each team: insert the team, its players, then its staff (head coach, then assistants); remember `code → team id`
  5. for each fixture: `createMatch({ tournamentId, groupId, matchNo: no, dateISO: date, time, venueId, courtId: null, homeTeamId, awayTeamId, totalSets: 5, officials: [], rosters: [] })`
  6. if `sets`: `setSetScores` → `completeMatch(winnerId)` → `setPublished(id, true)`

  Read ids from the values returned by `insert` and `createMatch`, never from `store.db`, because the local provider applies writes after a re-render.

- [ ] **Step 4: Run, expect PASS**
  Run: `node --experimental-strip-types src/lib/seed/pvl-2026.test.mjs`

- [ ] **Step 5: Commit**
  `git commit -am "feat(seed): loadPvl2026 creates Season 5 through the repository"`

### Task 3: League Setup card

**Files:**
- Modify: `src/app/console/league/page.tsx` (new `Pvl2026LoaderCard`, rendered above `<U21LoaderCard />` at ~line 815)

**Interfaces:**
- Consumes: `loadPvl2026`, `Pvl26SeedResult`, `PVL_2026_TEAMS`, `PVL_2026_FIXTURES` from `@/lib/seed/pvl-2026`; `useStore()`, `Button`, `plural` as already used in the file.

- [ ] **Step 1: Add `Pvl2026LoaderCard`**, using the same card markup as the PVL 2025 card.
  - Title: "Load PVL Season 5".
  - Body: "Official Prime Volleyball League Season 5 — Ahmedabad, 30 Nov – 23 Dec 2026. Adds the league, two pools, 10 teams, 141 players with shirt numbers and positions, coaches, and all 35 group fixtures with the results already played. Run the clean-up script first if old teams are still here."
  - Counts are computed from the dataset, not hard-coded.
  - Button: "Load Season 5".
  - Messages:
    - loaded: "Loaded 10 teams, 141 players, 35 fixtures (6 results)." (numbers from the result, not hard-coded)
    - already-loaded: "Season 5 is already loaded — nothing added."
    - blocked: "Nothing added: these teams already exist — run the clean-up script first: {names}." (error tone)

- [ ] **Step 2: Typecheck and build**
  Run: `npm run build` (with no `npm run dev` running in this folder)
  Expected: build succeeds.

- [ ] **Step 3: Check it by hand in local mode**
  Run: `NEXT_PUBLIC_AUTOSEED=off npm run dev`. In a fresh browser profile, open `/console/league` and click "Load Season 5".
  Expected:
  - the message reads "Loaded 10 teams, 141 players, 35 fixtures (6 results)."
  - a second click reads "already loaded"
  - `/` shows a next fixture and a table whose leader has at least 1 win (BT, 1–0 on the 2026-12-04 data)
  - `/team` lists 10 teams, `/matches` lists 6 results
  Stop the dev server afterwards.

- [ ] **Step 4: Full suite**
  Run: `npm test`
  Expected: every suite passes, including `pvl-2026`.

- [ ] **Step 5: Commit**
  `git commit -am "feat(console): Load PVL Season 5 card in League Setup"`

---

## Appendix: official snapshot, primevolleyballleague.com, 2026-12-03 (results re-pulled 2026-12-04)

Format: `#jersey Name (Nation if not India)`.

| Code | Name | City | Founded | Pool | Head coach | Assistant coaches |
|---|---|---|---|---|---|---|
| AD | Ahmedabad Defenders | Ahmedabad | 2022 | A | Dragan Bonic | Chinmay Shukla |
| BT | Bengaluru Torpedoes | Bengaluru | 2022 | A | David Lee | Hamraj Singh Virk |
| CH | Calicut Heroes | Kozhikode | 2022 | A | P Sivabalan | Vijesh Govindan; Ahamed Faiz P A |
| CB | Chennai Blitz | Chennai | 2022 | A | Harun Ahamed | Dinesh T; Selvaprabhu |
| MM | Mumbai Meteors | Mumbai | 2023 | A | Abhijit Bhattacharya | Anuvir Singh Saroha; Vivek Kamalakshan |
| DT | Delhi Toofans | New Delhi | 2024 | B | Fabio Menta | V V Jayakumar; Midhun M |
| GG | Goa Guardians | Panaji | 2025 | B | Borja Gonzalez Vicente | Viral Shah |
| KB | Kochi Blue Spikers | Kochi | 2022 | B | Size Vardhan | Varghese VJ; Lionel Bonnaure |
| KT | Kolkata Thunderbolts | Kolkata | 2022 | B | Hasse Ensio Mattila | Jagadeesh N; Ujwal Suvarna |
| TBH | Telugu Black Hawks | Hyderabad* | 2026 | B | Ariel Jorge Garcia | Naveen Raja Jacob M |

\* stated assumption.

**AD:** S #13 Jehan Malek, #16 Muthusamy Appavu · OH #10 Nandhagopal S, #11 Shiva Chandel, #21 Luvi Febrian Nugraha (Indonesia), #22 Fahri Septian Putratama (Indonesia) · U #8 Muhammad Nihal CK, #15 S V Guru Prasanth · MB #1 Akhin GS, #12 Dhruv Chaudhari, #18 Muhammed Iqbal T N, #20 Mehdi Jafarvand Mameh Del (Iran) · L #7 Shabad Gautam, #9 Ayush Chaudhary

**BT:** S #1 Matthew A. West (USA), #3 Akhilan K · OH #5 Joel Benjamin J, #7 Sethu TR, #11 Athul KP, #13 Tom Heptinstall (Australia) · U #4 Ibin Jose, #8 Brandon Rattray (USA) · MB #9 Nitin Minhas, #14 Muhammed Fawaz M, #15 Mujeeb MC, #17 Jishnu PV · L #10 Naji Ahmed, #20 Midhunkumar B

**CH:** S #2 Kabilan M, #8 Brett Walsh (Canada) · OH #6 Anu James, #7 Mahendra Dhurwe, #9 Santhosh, #91 Steven Marshall (Canada) · U #1 Sarthak Singh Jadon, #22 Brayan Francisco Valle Garcia (Cuba) · MB #3 Sujith, #4 Sivanesan V, #10 Emil Tolly Joseph, #18 Abdul Jaleel T · L #13 Anoop A, #17 Manikandan

**CB:** S #6 Nanjil Surya, #15 Kunal Das · OH #5 Mohammed Zamrud, #7 Shon T John, #8 Soham More, #14 Mihajlo Stankovic (Serbia) · U #10 Srinath S, #12 Jerome Vinith · MB #1 Vignesh S, #3 Anvar, #9 Tanguy Vianney (France), #11 Leandro Jose (Colombia) · L #2 Surendran, #13 Srikanth

**MM:** S #3 Manpreet Singh, #17 Om Vasant Lad · OH #2 Amit, #7 Sahil, #9 Atvars Ozolins (Latvia), #11 Mritunjoy Mahanta, #13 Dheeraj Bhatia · U #14 Kristers Dardzāns (Latvia), #15 Dhilipkumar M · MB #4 Shubham Yadav, #6 Karthik A, #8 Petter Alstad Ostvik (Norway), #12 Amal James Varghese · L #1 Naveen Kumar J, #5 Nabeel N

**DT:** S #1 Lal Sujan MV, #18 Muhammed Shamil OK · OH #7 Sheik Numan, #9 George Anthony, #19 Amadou Laye Samb (Serbia) · U #5 Willian Alejandro Bermudez Narvaez (Colombia), #14 Deepak Kumar M, #17 Abhishek Rajeev · MB #10 James Wier (Australia), #11 Muhammed Jasim, #15 Arshak Sinan, #16 Pravin P · L #2 Anand K, #4 Aljo Sabu

**GG:** S #2 Aravindhan S, #16 Jayraj Chavda · OH #4 Soumya Pareek, #9 Nato Dickinson (USA), #18 Kartik Sharma, #21 Visakh · U #5 Jibin Sebastian, #17 Reda Haikal (Egypt) · MB #10 Arunprasath M, #13 Srajan Shetty, #14 LM Manoj, #77 Shunichiro Sato (Japan) · L #11 Soorya Santosh, #15 Shibin TS

**KB:** S #3 Sourav KP, #13 Marko Kostovic (Serbia) · OH #2 Hemanth P, #6 N Vikraman, #9 Naveed Khan, #18 Vignesh Raj · U #5 Christoph Marks (Germany), #17 Nagesh · MB #7 Magloire Mayaula Nzeza (Congo (DRC)), #10 Bibin Binoy, #11 Shameemudheen, #14 Arshad KS · L #1 Amal K Thomas, #15 Adarsh K

**KT:** S #13 Janshad U, #15 Jithin N · OH #5 Rahul K, #6 Pankaj Sharma, #9 Lars Kristian Ekeland (Norway), #17 Sharan KP · U #8 Chetan Raju Balbudhe, #12 Samuli Ville Mikael Kaislasalo (Finland) · MB #4 Krzysztof Rejno (Poland), #11 Ashwal Rai, #16 Jasjodh Singh, #19 Prince Koundal · L #3 Venu Chikkanna, #7 Akshay KR

**TBH:** S #1 Mouhsin P A, #17 Munish Venkatesan, #25 Arshdeep Singh Dosanjh (Australia) · OH #4 Deepak, #10 Kokkiligadda Lucky Ananth, #19 Hector Alexis Cruz Cepin (Dominican Republic) · U #2 Hernan Federico Pereyra (Argentina), #15 Kaila Vishnu Vardhan Babu · MB #5 Robin Varughese, #7 John Joseph E J, #9 Mettu Velangin Siril Reddy, #14 Namith M N · L #6 Hari Prasad BS, #8 Deepu Venugopal M

**Fixtures** (`no date time home-away [sets home-away]`). Semi-finals (21 Dec) and the final (23 Dec) are not loaded, because their teams are not yet known.

```
1 2026-11-30 18:30 AD-CB [5-15,11-15,15-10,19-21]
2 2026-12-01 18:30 GG-KB [15-12,9-15,8-16,15-13,15-13]
3 2026-12-01 20:30 TBH-DT [8-15,12-15,15-13,17-19]
4 2026-12-02 18:30 AD-CH [15-13,10-15,15-11,15-12]
5 2026-12-03 18:30 BT-KT [21-20,15-8,15-11]
6 2026-12-03 20:30 MM-DT [10-15,15-13,18-16,15-12]
7 2026-12-04 18:30 TBH-KB
8 2026-12-04 20:30 CH-CB
9 2026-12-05 18:30 DT-GG
10 2026-12-05 20:30 BT-MM
11 2026-12-06 18:30 CH-TBH
12 2026-12-06 20:30 AD-KB
13 2026-12-07 18:30 DT-KT
14 2026-12-07 20:30 CB-MM
15 2026-12-08 18:30 GG-TBH
16 2026-12-08 20:30 BT-AD
17 2026-12-09 18:30 CH-KT
18 2026-12-10 18:30 AD-MM
19 2026-12-10 20:30 KB-DT
20 2026-12-11 18:30 GG-CB
21 2026-12-11 20:30 CH-BT
22 2026-12-12 18:30 TBH-MM
23 2026-12-12 20:30 KB-KT
24 2026-12-13 18:30 DT-CB
25 2026-12-13 20:30 GG-AD
26 2026-12-14 18:30 MM-CH
27 2026-12-14 20:30 TBH-BT
28 2026-12-15 18:30 KT-GG
29 2026-12-16 18:30 BT-DT
30 2026-12-16 20:30 CB-KB
31 2026-12-17 18:30 KT-TBH
32 2026-12-18 18:30 MM-GG
33 2026-12-18 20:30 KB-CH
34 2026-12-19 18:30 CB-BT
35 2026-12-19 20:30 KT-AD
```

Results are pinned to the 2026-12-04 re-pull (squads, coaches and fixtures were unchanged from 2026-12-03). Matches 7–8 (4 Dec) had not been played when it was taken. Results that land later are entered from the console's post-match review, or scored live.
