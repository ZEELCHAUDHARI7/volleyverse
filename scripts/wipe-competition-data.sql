-- =====================================================================
-- VOLLEYTICS — WIPE ALL COMPETITION DATA (before loading PVL Season 5)
-- =====================================================================
-- Run in the Supabase SQL Editor, in two steps.
--
-- DELETES, PERMANENTLY: every league, season, division, tournament, pool,
-- venue, court, team, team honour, staff member, player, squad
-- registration, match, set score, scoresheet roster, official, tracked
-- rally (stat event) and live scoreboard. There is no undo.
--
-- KEEPS: every login (auth.users) and every role (user_roles,
-- console_admins), so staff can still sign in to the console.
--
-- AFTER IT RUNS the public site is empty until a signed-in admin clicks
-- "Load PVL Season 5" in League Setup (see
-- docs/superpowers/specs/2026-12-03-pvl-season-5-load-design.md).
-- =====================================================================


-- ---------------------------------------------------------------------
-- STEP 1 — PREVIEW (read-only). Run this block on its own first.
-- It lists what STEP 2 will delete, and the role tables it keeps.
-- ---------------------------------------------------------------------
select 'DELETE' as action, 'leagues' as table_name, count(*) as row_count from public.leagues
union all select 'DELETE', 'seasons',           count(*) from public.seasons
union all select 'DELETE', 'divisions',         count(*) from public.divisions
union all select 'DELETE', 'tournaments',       count(*) from public.tournaments
union all select 'DELETE', 'tournament_groups', count(*) from public.tournament_groups
union all select 'DELETE', 'venues',            count(*) from public.venues
union all select 'DELETE', 'courts',            count(*) from public.courts
union all select 'DELETE', 'teams',             count(*) from public.teams
union all select 'DELETE', 'team_honours',      count(*) from public.team_honours
union all select 'DELETE', 'staff',             count(*) from public.staff
union all select 'DELETE', 'players',           count(*) from public.players
union all select 'DELETE', 'team_players',      count(*) from public.team_players
union all select 'DELETE', 'matches',           count(*) from public.matches
union all select 'DELETE', 'match_sets',        count(*) from public.match_sets
union all select 'DELETE', 'match_rosters',     count(*) from public.match_rosters
union all select 'DELETE', 'match_officials',   count(*) from public.match_officials
union all select 'DELETE', 'stat_events',       count(*) from public.stat_events
union all select 'DELETE', 'match_live_state',  count(*) from public.match_live_state
union all select 'KEEP',   'user_roles',        count(*) from public.user_roles
union all select 'KEEP',   'console_admins',    count(*) from public.console_admins;


-- ---------------------------------------------------------------------
-- STEP 2 — WIPE. Run this block on its own, after checking STEP 1.
-- One transaction: if any delete fails, nothing is deleted.
-- Order is children first, so no foreign key blocks a delete.
-- ---------------------------------------------------------------------
begin;

delete from public.stat_events;        -- tracked rallies
delete from public.match_live_state;   -- live scoreboards (incl. stuck "live" matches)
delete from public.match_officials;
delete from public.match_rosters;
delete from public.match_sets;
delete from public.matches;
delete from public.team_players;       -- squad registrations
delete from public.players;            -- people, incl. rows with no team
delete from public.staff;
delete from public.team_honours;
delete from public.teams;
delete from public.tournament_groups;
delete from public.tournaments;
delete from public.divisions;
delete from public.seasons;
delete from public.leagues;
delete from public.courts;
delete from public.venues;

commit;

-- Check: every competition table should now read 0, roles unchanged.
select 'leagues' as table_name, count(*) as row_count from public.leagues
union all select 'teams',          count(*) from public.teams
union all select 'players',        count(*) from public.players
union all select 'team_players',   count(*) from public.team_players
union all select 'matches',        count(*) from public.matches
union all select 'stat_events',    count(*) from public.stat_events
union all select 'match_live_state', count(*) from public.match_live_state
union all select 'user_roles (kept)',     count(*) from public.user_roles
union all select 'console_admins (kept)', count(*) from public.console_admins;
