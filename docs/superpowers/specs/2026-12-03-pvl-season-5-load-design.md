# PVL Season 5 (2026) data load — design

Date: 2026-12-03 · Size: small project · Status: awaiting approval

## Why

The live site is full of test and stale data (QA teams, 0–0 results, a match
stuck "live" for days, two "VolleyVerse League" rows). The league it should
show is the **Prime Volleyball League, Season 5**, played entirely in
**Ahmedabad**, 30 Nov – 23 Dec 2026. Someone on the user's side will score the
matches courtside, and the graphs those matches produce are meant for the
league's Instagram. So the site needs the real season, with real squads, and
nothing else.

## Goals

- Remove every piece of competition data from production (leagues, seasons,
  tournaments, venues, teams, players, staff, matches, set scores, stat
  events, live-score rows, and the 225 player rows that belong to no team).
- Keep every login and role (`auth.users`, `user_roles`, `console_admins`) so
  staff can still reach the console.
- Load Season 5 from the **official** source only, ready to score: every
  player has a shirt number and a position.
- Already-played matches carry their official final set scores, so the table
  is right from day one.

## Non-goals

- The user-flow / sign-in rework. That is the next project, designed separately.
- Semi-finals and final: their teams are not known yet; added from the console.
- Team logos and colours (no colour field exists; the logos belong to the
  franchises — add later if the user has permission).
- Super Point / Super Serve scoring rules.
- Removing any feature. The PVL 2025 and U21 loaders stay where they are.

## Anti-goals

- Any invented or guessed value (a number, a position, a captain, an arena).
- Hand-stored statistics. The official site publishes team stats for played
  matches; they are **not** loaded. Stats only ever come from stat events.
- A permanent "delete everything" button in the console.
- A second copy of the season when the loader is run twice.

## Source

The official site, primevolleyballleague.com, read in a browser (it is
JavaScript-rendered). It serves its own public JSON, same origin:
`/api/public/teams?season=5`, `/api/public/fixtures`, `/api/public/seasons`.
Snapshot taken 2026-12-03: 10 teams, 141 players (Mumbai 15, everyone else 14),
every player with a number and a position, no duplicate numbers within a team;
35 group-stage fixtures plus two semi-finals and a final (teams to be decided).
Wikipedia (48 matches, "Super 5") and Sportskeeda (1 Oct squads) are stale and are not used.

## Approaches

| | How | Trade-off |
|---|---|---|
| **A (chosen)** | SQL clean-up script the user runs in the Supabase SQL editor, then a "Load PVL Season 5" card in League Setup that writes through `DataProvider` | Two steps. The script reaches rows the app can't see; the data goes in through the same path the scorer and the graphs read |
| B | One SQL script that deletes and inserts | One step, but it bypasses `mappers.ts` and the `players`/`team_players` split. It can't be tested before it touches the live data, and it doesn't work in local mode |
| C | One console button that wipes and loads | It can't reach the 225 player rows with no team, and it leaves a destructive button in the console |

The user picked A.

## Design

### 1. Clean-up script: `scripts/wipe-competition-data.sql`

- One transaction. It prints row counts per table before, deletes, then prints them again.
- It names every competition table explicitly: `stat_events, match_live_state,
  match_officials, match_rosters, match_sets, matches, team_players, players,
  staff, team_honours, teams, tournament_groups, tournaments, divisions,
  seasons, leagues, courts, venues`. It never touches `user_roles`,
  `console_admins` or `auth.*`.
- The header says what it does, that it can't be undone, and the order of the
  steps below.

### 2. Dataset + loader: `src/lib/seed/pvl-2026.ts`

Same shape and the same no-guessing rules as `u21-guardians-trophy.ts`:

- **League** "Prime Volleyball League", active.
- **Season** "Season 5", 2026-11-30 → 2026-12-23, active.
- **Tournament** "PVL Season 5", `GROUPS_KNOCKOUT`, venue Ahmedabad, same dates.
- **Groups** Pool A (BT, CH, AD, CB, MM) and Pool B (GG, TBH, DT, KT, KB).
- **Venue** "Ahmedabad", city Ahmedabad. No arena name: the source gives none.
- **Teams**: the official names and short codes (AD, BT, CH, CB, DT, GG, KB, KT, MM, TBH).
  - City is the official one. Telugu Black Hawks has none in the source, so it
    is set to Hyderabad (a stated assumption, editable in the console).
  - `founded` is the franchise's debut-season year, taken from the official
    data (S1 = 2022 … S5 = 2026; Telugu Black Hawks debut as S5 under that name).
  - Honours: none. `insert("teams")` does not write `team_honours` on
    Supabase, so honours set here would exist locally only.
- **Players**: official name, shirt number and nationality, with the position
  mapped from the official role:
  - Setter → S
  - Attacker → OH
  - Universal → U (the site shows these as "Opposite Hitter"; the repo keeps
    Universal distinct, as the 2025 seed does)
  - Blocker / Middle Blocker → MB
  - Libero → L

  No captains, because the source lists none. Height and photo are null.
- **Staff**: head coach plus assistant coaches, from the official team data.
- **Fixtures**: all 35 group-stage matches, each with:
  - match number, date, time and the Ahmedabad venue
  - best of 5 sets, home team = first-listed
  - the pool's group when both teams are in it; null for cross-pool games
- **Played matches**: loaded as completed and published, with the official set
  scores and winner. They have no stat events, so their reports show the
  score only. The data is pulled fresh from the official feed just before
  merging, so the latest results go in.
- `loadPvl2026(store)`:
  - If the Season 5 league already exists, it adds nothing and says so.
  - If any team already exists with a Season 5 team's name, it adds nothing and
    lists the clashing names. This is the signal to run the clean-up script
    first. It never builds a second squad next to an old one.
  - Otherwise it creates the chain above in dependency order, with every team
    and player written before the first match.
  - It never deletes. Provider-agnostic.
- Set scores are taken exactly as published. PVL's Super Point rule makes
  scores like 8–16 legal, so nothing is checked against FIVB deuce rules.

### 3. Console: League Setup card

A "Load PVL Season 5" card next to the existing loaders. It states what it
adds (10 teams, 141 players, 35 fixtures, N results). After it runs, it
reports the counts, or "already loaded".

### 4. Tests: `src/lib/seed/pvl-2026.test.mjs`, added to `npm test`

The tests check the dataset:
- 10 teams, 141 players
- unique numbers within each team, every player has a position
- every fixture's teams exist, and each team plays 7 group games
- in every played set there is no tie and the winner has at least 15 (no
  lead-by-2 check: Super Point makes the official 21–20 in match 5 legal),
  and the match winner takes exactly 3 sets

They also check the loader: run against an in-memory store, it creates
exactly that, and a second run adds nothing.

### 5. Order on production

1. Merge and deploy.
2. The user runs the clean-up script in the Supabase SQL editor.
3. A signed-in admin clicks "Load PVL Season 5".
4. Check the homepage, table, teams and fixtures as a signed-out visitor.

## Settled while planning

- Scheduled fixtures stay unpublished. `pickNextFixture` reads every scheduled
  match, and standings read published completed matches only. So upcoming
  games show as "next fixture" and played results count in the table.
- Cross-pool games get `groupId: null`. Standings ignore groups today.
- Known risk, out of scope: the courtside scorer has no Super Point or Super
  Serve, so a scored PVL match can end on a different score than the official one.
