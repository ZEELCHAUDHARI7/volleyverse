"use client";

import Link from "next/link";
import { groupByDay, latestResults, localDateISO, upcomingFixtures } from "@/lib/home";
import { lines, topBy } from "@/lib/metrics";
import {
  Aurora,
  Reveal,
  SectionLabel,
  ShowcaseSkeleton,
  usePublished,
} from "@/components/showcase";

export default function MatchesPage() {
  const { ready, db, matches: published, events } = usePublished();
  if (!ready) return <ShowcaseSkeleton />;

  // Same-day matches in kick-off order, newest first.
  const matches = latestResults(published);
  const now = Date.now();
  const fixtureDays = groupByDay(upcomingFixtures(db.matches, now), localDateISO(now));
  const teamName = (id: string) => db.teams.find((t) => t.id === id)?.name ?? "TBD";

  return (
    <div className="relative overflow-hidden">
      <Aurora subtle />
      <div className="relative mx-auto max-w-6xl px-4 py-14 md:px-8">
        <Reveal>
          <SectionLabel>Results</SectionLabel>
          <h1 className="stat-display text-5xl font-extrabold uppercase sm:text-7xl">
            Match <span className="text-gradient">Reports</span>
          </h1>
          <p className="mt-3 max-w-md text-sm text-dim sm:text-base">
            Every published match, with the numbers that decided it.
          </p>
          {fixtureDays.length > 0 && (
            <a
              href="#upcoming"
              className="data-type mt-4 inline-block text-[11px] font-semibold uppercase tracking-[0.25em] text-accent"
            >
              Upcoming fixtures ↓
            </a>
          )}
        </Reveal>

        <div className="mt-10 space-y-3">
          {matches.length === 0 && (
            <Reveal>
              <div className="card-premium relative overflow-hidden rounded-2xl p-10 text-center">
                <div className="court-lines absolute inset-0" aria-hidden />
                <p className="stat-display relative text-xl font-bold uppercase">
                  No match reports yet
                </p>
                <p className="relative mt-2 text-sm text-dim">
                  Check back after the next game.
                </p>
              </div>
            </Reveal>
          )}
          {matches.map((m, i) => {
            const ls = lines(
              db.players,
              events.filter((e) => e.matchId === m.id),
            );
            const top = topBy(ls, "points");
            const topPlayer = top && db.players.find((p) => p.id === top.playerId);
            const venue = db.venues.find((v) => v.id === m.venueId);
            let homeSets = 0;
            let awaySets = 0;
            for (const s of m.setScores) {
              if (s.homePoints > s.awayPoints) homeSets++;
              else if (s.awayPoints > s.homePoints) awaySets++;
            }
            return (
              <Reveal key={m.id} delay={i * 90}>
                <Link
                  href={`/matches/${m.id}`}
                  className="card-premium shine group flex flex-wrap items-center justify-between gap-4 rounded-2xl px-6 py-5"
                >
                  <div className="flex items-center gap-5">
                    <span
                      aria-hidden
                      className="stat-display text-outline hidden text-4xl font-extrabold sm:block"
                    >
                      {String(matches.length - i).padStart(2, "0")}
                    </span>
                    <div>
                      <p className="stat-display text-xl font-extrabold uppercase sm:text-2xl">
                        {teamName(m.homeTeamId)}{" "}
                        <span className="tnum text-accent">
                          {homeSets}–{awaySets}
                        </span>{" "}
                        {teamName(m.awayTeamId)}
                      </p>
                      <p className="mt-0.5 text-xs uppercase tracking-wider text-dim">
                        {m.dateISO}
                        {venue ? ` · ${venue.name}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    {topPlayer && top && (
                      <p className="text-sm text-dim">
                        Top scorer{" "}
                        <span className="font-semibold text-ink">{topPlayer.fullName}</span>
                        <span className="stat-display tnum ml-2 font-extrabold text-accent">
                          {top.points} pts
                        </span>
                      </p>
                    )}
                    <span
                      aria-hidden
                      className="translate-x-0 text-accent opacity-0 transition-all duration-300 group-hover:translate-x-1 group-hover:opacity-100"
                    >
                      →
                    </span>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>

        {fixtureDays.length > 0 && (
          <section id="upcoming" className="mt-16 scroll-mt-24">
            <SectionLabel>Schedule</SectionLabel>
            <h2 className="stat-display text-4xl font-extrabold uppercase sm:text-5xl">
              Upcoming <span className="text-gradient">Fixtures</span>
            </h2>
            {fixtureDays.map((g) => (
              <div key={g.dateISO} className="mt-8">
                <p className="data-type text-[11px] font-semibold uppercase tracking-[0.3em] text-accent">
                  {g.label}
                </p>
                <ul className="card-premium mt-2 divide-y divide-line/60 rounded-2xl">
                  {g.items.map((m) => {
                    const venue = db.venues.find((v) => v.id === m.venueId);
                    return (
                      <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4">
                        <span className="data-type tnum w-12 shrink-0 text-sm text-dim">
                          {m.time ? m.time.slice(0, 5) : "TBC"}
                        </span>
                        <span className="min-w-0 flex-1 font-semibold">
                          <span className="block sm:hidden">
                            <span className="block truncate">{teamName(m.homeTeamId)}</span>
                            <span className="block truncate">{teamName(m.awayTeamId)}</span>
                          </span>
                          <span className="hidden sm:inline">
                            {teamName(m.homeTeamId)} <span className="text-dim">v</span>{" "}
                            {teamName(m.awayTeamId)}
                          </span>
                        </span>
                        <span className="data-type shrink-0 text-[10px] uppercase tracking-wider text-dim">
                          {m.matchNo ? `M${m.matchNo}` : ""}
                          {venue && (
                            <span className="hidden sm:inline">
                              {m.matchNo ? " · " : ""}
                              {venue.name}
                            </span>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
