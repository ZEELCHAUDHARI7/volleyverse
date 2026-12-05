"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLiveMatch, useMatchContext } from "@/components/live-match";
import { kickoffISO } from "@/lib/live-score";
import { dayLabel, localDateISO } from "@/lib/home";
import { setTally } from "@/lib/analytics/general";
import type { Match, Team, Venue } from "@/lib/types";

/**
 * The card in the home page's hero: the first thing a fan reads. During a
 * match it is the live score; otherwise the next fixture with a countdown.
 * The latest result sits underneath either way.
 */
export function HomeMatchCard({
  next,
  nextVenue,
  latest,
  teams,
}: {
  next: Match | null;
  nextVenue: Venue | undefined;
  latest: Match | undefined;
  teams: Team[];
}) {
  const live = useLiveMatch();
  const { homeTeam, awayTeam } = useMatchContext(live.match);
  const team = (id: string) => teams.find((t) => t.id === id);
  const name = (id: string) => team(id)?.name ?? "TBD";

  const isLive = live.ready && live.match && live.state;

  return (
    <div className="hero-card w-full rounded-2xl p-5 sm:p-6">
      {isLive && live.match && live.state ? (
        <LiveView
          home={homeTeam?.name ?? "Home"}
          away={awayTeam?.name ?? "Away"}
          state={live.state}
        />
      ) : next ? (
        <NextView
          next={next}
          venue={nextVenue}
          home={name(next.homeTeamId)}
          away={name(next.awayTeamId)}
        />
      ) : (
        <p className="data-type text-[11px] uppercase tracking-[0.3em] text-dim">
          No fixtures scheduled
        </p>
      )}

      {latest && (
        <Link
          href={`/matches/${latest.id}`}
          className="group mt-5 block border-t border-line pt-4 text-sm"
        >
          <span className="data-type block text-[10px] uppercase tracking-[0.3em] text-dim">
            Last result
          </span>
          <span className="mt-1 flex items-center justify-between gap-3">
            <span className="font-semibold text-ink">
              {name(latest.homeTeamId)}{" "}
              <span className="stat-display tnum text-accent">
                {setTally(latest).home}–{setTally(latest).away}
              </span>{" "}
              {name(latest.awayTeamId)}
            </span>
            <span aria-hidden className="text-accent transition-transform group-hover:translate-x-1">
              →
            </span>
          </span>
        </Link>
      )}
    </div>
  );
}

function LiveView({
  home,
  away,
  state,
}: {
  home: string;
  away: string;
  state: NonNullable<ReturnType<typeof useLiveMatch>["state"]>;
}) {
  const rows: Array<{ side: "US" | "OPP"; name: string; score: number }> = [
    { side: "US", name: home, score: state.usScore },
    { side: "OPP", name: away, score: state.oppScore },
  ];
  return (
    <>
      <p className="flex items-center gap-2">
        <span className="live-ring inline-block h-2 w-2 rounded-full bg-err" />
        <span className="data-type text-[11px] font-bold uppercase tracking-[0.3em] text-err">Live</span>
        <span className="data-type text-[11px] uppercase tracking-[0.25em] text-dim">
          · Set {state.set} · Sets {state.usSets}–{state.oppSets}
        </span>
      </p>
      <div className="mt-4 space-y-2">
        {rows.map((r) => (
          <div key={r.side} className="flex items-center justify-between gap-3">
            <p className="stat-display truncate text-xl font-extrabold uppercase sm:text-2xl">
              {r.name}
              {state.rally.serving === r.side && (
                <span aria-label="serving" className="ml-2 align-middle text-xs text-accent">
                  ● serving
                </span>
              )}
            </p>
            <p
              className={`led tnum text-4xl font-semibold ${state.rally.serving === r.side ? "text-accent" : ""}`}
            >
              {r.score}
            </p>
          </div>
        ))}
      </div>
      <Link
        href="/live"
        className="mt-5 inline-flex rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-accent-ink transition-opacity hover:opacity-90"
      >
        Watch live →
      </Link>
    </>
  );
}

function NextView({
  next,
  venue,
  home,
  away,
}: {
  next: Match;
  venue: Venue | undefined;
  home: string;
  away: string;
}) {
  return (
    <>
      <p className="data-type text-[11px] font-semibold uppercase tracking-[0.3em] text-accent">
        Next match{next.matchNo ? ` · M${next.matchNo}` : ""}
      </p>
      <p className="stat-display mt-3 text-2xl font-extrabold uppercase leading-tight sm:text-3xl">
        {home}
        <span className="mx-2 text-base text-dim">vs</span>
        <span className="text-accent">{away}</span>
      </p>
      <p className="mt-2 text-sm text-dim">
        {dayLabel(next.dateISO, localDateISO(Date.now()))}
        {next.time ? ` · ${next.time.slice(0, 5)}` : ""}
        {venue ? ` · ${venue.name}` : ""}
      </p>
      <Countdown toISO={kickoffISO(next)} />
      <Link
        href="/live"
        className="mt-5 inline-flex rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-accent-ink transition-opacity hover:opacity-90"
      >
        Match centre →
      </Link>
    </>
  );
}

/** Time to kick-off as "2d 04h 10m", or "02h 16m 39s" on the day. */
function Countdown({ toISO }: { toISO: string }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const target = new Date(toISO).getTime();
    const tick = () => setLeft(Math.max(0, target - Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [toISO]);
  if (left === null) return <p className="led mt-4 text-3xl">--</p>;
  const d = Math.floor(left / 86_400_000);
  const h = Math.floor(left / 3_600_000) % 24;
  const m = Math.floor(left / 60_000) % 60;
  const s = Math.floor(left / 1000) % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  const parts: Array<[string, string]> =
    d > 0
      ? [[String(d), "d"], [pad(h), "h"], [pad(m), "m"]]
      : [[pad(h), "h"], [pad(m), "m"], [pad(s), "s"]];
  return (
    <p className="mt-4 flex items-baseline gap-3" aria-label="Time to kick-off">
      {parts.map(([n, unit]) => (
        <span key={unit}>
          <span className="led tnum text-3xl font-semibold sm:text-4xl">{n}</span>
          <span className="data-type ml-1 text-xs uppercase text-dim">{unit}</span>
        </span>
      ))}
    </p>
  );
}
