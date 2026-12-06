# Super Point and Super Serve in the courtside scorer

Date: 2026-12-05. Status: agreed in chat ("go with your flow"); short design.

## Intent

PVL Season 5 plays two scoring rules the scorer cannot record today, so a
real PVL match cannot be scored on `/spikes`:

- **Super Point.** A team calls it before a rally. If the caller wins the
  rally it scores 2; if it loses, the opponent scores 2.
- **Super Serve.** An ace no receiver touched is worth 2.

Admins are the only scorers. Live-scoring traffic is out of scope.

## Rules as built (from Khel Now / MyKhel PVL rule write-ups; volleyballworld.com refuses fetches)

- One Super Point per team per set, callable only while that team has
  12 points or fewer, and only before the serve. (Built as "fewer than 11"
  from the 2023 write-ups; changed to 12 on 2026-12-06, as the owner confirmed
  the league's rule. A lost call giving the opponent 2 was confirmed then too.)
- A rally is worth 2 when a Super Point was called on it or it ended on a
  Super Serve. Never 4: the two do not stack.
- A set to 15 goes to the first team to reach 15. A two-point lead is
  needed only once the score has been level at 14-14. So 15-14 (13-14 plus
  a 2-point rally) and 16-14 end a set; after 14-14, 16-15 does not.
- The referee can close a deuce one clear (the official #5 BT v KT set
  ended 21-20), so the scorer offers "End set here" when the leader has 15+
  and leads. It is undoable.

## Approaches considered

1. **Marker event for the call + new ace type (chosen).** `SUPER_POINT` is a
   non-scoring event the calling team logs at the start of the rally;
   the next rally-ending event in that set scores 2. `SERVE_SUPER` is an
   ace worth 2, counted as an ace everywhere aces are counted. Keeps the
   score derivable from `stat_events` alone (the core invariant).
2. A `points` or `super` column on the rally-ending event. Loses who called
   the Super Point, which the once-per-set limit needs, and still needs a
   migration.
3. A Super Serve marker logged beside a plain `SERVE_ACE`. Rejected: two
   events from one tap can share a millisecond timestamp, and the match
   report sorts by timestamp, so the marker could land on the wrong rally.

## Details left to the builder (my calls)

- `player_id` is NOT NULL, so the Super Point marker names the calling
  team's P1 at the moment of the call. Metrics ignore the type.
- Super Serve is a button in the server's panel. A flick on the server
  stays a plain ace, so ordinary aces cost no extra tap.
- Undo order: reopen a referee-ended set, then the last tap, then the call,
  then the last rally. Rewinding a rally restores its call; the marker
  event stays.
- Each ace event counts once in counting stats (aces, earned points),
  whatever it was worth.

## Database

New migration `supabase/migrations/2026-12-05-super-point-super-serve.sql`
widens the `stat_events.type` CHECK with `SERVE_SUPER` and `SUPER_POINT`,
and counts `SERVE_SUPER` as an ace in `match_statistics`. It must run in
Supabase before this code is deployed, or the inserts are refused.
