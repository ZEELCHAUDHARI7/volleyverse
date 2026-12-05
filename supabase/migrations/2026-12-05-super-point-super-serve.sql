-- PVL Super Point and Super Serve: two new stat_events types.
--
--   SERVE_SUPER  a Super Serve, an ace no receiver touched, worth two points
--   SUPER_POINT  a team's Super Point call, logged before the serve: the next
--                rally of the set is worth two to whoever wins it
--
-- RUN THIS IN SUPABASE BEFORE THE SCORER WITH THE SUPER POINT AND SUPER SERVE
-- BUTTONS IS DEPLOYED. The store shows a write on screen first and sends it to
-- the database afterwards, so a type the CHECK constraint refuses fails
-- silently: the scorer sees the 2 points land while the database drops the event.
--
-- Safe to run early, and more than once: widening a constraint cannot reject
-- a row that is already stored, and the build live today writes neither type.

-- 1. Let stat_events accept the two new types. The constraint was unnamed in
--    the original schema, so it is found by its definition, not by its name.
do $$
declare c text;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'stat_events'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%SPIKE_POINT%'
  loop
    execute format('alter table stat_events drop constraint %I', c);
    raise notice 'Dropped constraint %', c;
  end loop;
end $$;

alter table stat_events add constraint stat_events_type_check
  check (type in (
    'SPIKE_POINT','SPIKE_TOOL','SPIKE_IN','SPIKE_ERR','SPIKE_BLOCKED',
    'RECV_PERFECT','RECV_GOOD','RECV_POOR','RECV_ERR',
    'SET_ASSIST','SET_GOOD','SET_ERR',
    'BLOCK_WIN','BLOCK_MISS','BLOCK_TOOLED',
    'SERVE_ACE','SERVE_SUPER','SERVE_IN','SERVE_ERR',
    'DIG_SUPER','DIG_SAVE','DIG_FAIL',
    'FAULT_NET','FAULT_FOUR_HITS','FAULT_DOUBLE','FAULT_ROTATION',
    'SUPER_POINT'
  ));

-- 2. match_statistics: a Super Serve is an ace. The app derives its own
--    numbers and does not read this view, so this step only keeps the view
--    honest. "create or replace" keeps the standings view that reads it, but
--    it also resets the view's options, so security_invoker is restated. If
--    this step fails for any reason, step 1 has still been applied.
do $$
begin
  execute $view$
    create or replace view match_statistics with (security_invoker = true) as
    select
      m.id as match_id,
      t.id as team_id,
      (select count(*) from match_sets s
        where s.match_id = m.id
          and ((t.id = m.home_team_id and s.home_points > s.away_points)
            or (t.id = m.away_team_id and s.away_points > s.home_points))) as sets_won,
      (select coalesce(sum(case when t.id = m.home_team_id then s.home_points else s.away_points end), 0)
        from match_sets s where s.match_id = m.id) as points,
      count(*) filter (where e.type in ('SERVE_ACE','SERVE_SUPER')) as aces,
      count(*) filter (where e.type = 'BLOCK_WIN') as blocks,
      count(*) filter (where e.type in ('SPIKE_ERR','SPIKE_BLOCKED','SERVE_ERR','RECV_ERR','SET_ERR','BLOCK_MISS','DIG_FAIL')) as errors,
      round(100.0 * count(*) filter (where e.type in ('SPIKE_POINT','SPIKE_TOOL'))
        / nullif(count(*) filter (where e.type in ('SPIKE_POINT','SPIKE_TOOL','SPIKE_IN','SPIKE_ERR','SPIKE_BLOCKED')), 0), 1) as attack_pct,
      round(100.0 * count(*) filter (where e.type in ('SERVE_ACE','SERVE_SUPER','SERVE_IN'))
        / nullif(count(*) filter (where e.type in ('SERVE_ACE','SERVE_SUPER','SERVE_IN','SERVE_ERR')), 0), 1) as service_pct,
      round(100.0 * count(*) filter (where e.type in ('RECV_PERFECT','RECV_GOOD'))
        / nullif(count(*) filter (where e.type in ('RECV_PERFECT','RECV_GOOD','RECV_POOR','RECV_ERR')), 0), 1) as reception_pct
    from matches m
    join teams t on t.id in (m.home_team_id, m.away_team_id)
    left join stat_events e on e.match_id = m.id and e.team_id = t.id
    group by m.id, t.id
  $view$;
  raise notice 'match_statistics now counts Super Serves as aces';
exception when others then
  raise notice 'match_statistics left as it was (%). Step 1 is what the scorer needs.', sqlerrm;
end $$;

-- 3. Check: this should print one row ending in ... 'SUPER_POINT'::text]))
select conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'stat_events'::regclass and conname = 'stat_events_type_check';
