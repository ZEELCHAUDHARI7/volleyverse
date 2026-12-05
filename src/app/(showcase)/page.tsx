"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { seasonLabel } from "@/lib/format";
import {
  groupByDay,
  instagramEmbedUrl,
  latestResults,
  localDateISO,
  tilesWithData,
  upcomingFixtures,
} from "@/lib/home";
import { INSTAGRAM_POSTS } from "@/lib/instagram-posts";
import { lines, seasonRecord, standings, topBy } from "@/lib/metrics";
import type { RecordStat } from "@/lib/metrics";
import { setTally } from "@/lib/analytics/general";
import { CountUp, Reveal, ShowcaseSkeleton, usePublished } from "@/components/showcase";
import {
  BroadcastTicker,
  Kicker,
  Magnetic,
  Parallax,
  RafterBanner,
  type TickerItem,
} from "@/components/match-night";
import { HomeMatchCard } from "@/components/home-match-card";
import { LinkButton } from "@/components/ui";
import { LiveNow } from "@/components/live-now";
import { useActiveLeague } from "@/lib/store";
import { POSITION_LABEL } from "@/lib/types";
import type { Match } from "@/lib/types";
import heroPhoto from "@/assets/photos/hero-spike.jpg";
import crowdPhoto from "@/assets/photos/crowd-spike.jpg";
import courtPhoto from "@/assets/photos/ball-court.jpg";

/**
 * The league homepage. The first screen answers what a fan came for: what is
 * live or next, and the latest result, over a full-bleed match photo. Then
 * the fixtures and results, the whole table, the season in numbers, the
 * league's own Instagram posts, and (once matches are scored courtside) the
 * player spotlight and records.
 *
 * Every number and name derives from store data: published matches for
 * results, scheduled fixtures for what is coming. Nothing is hardcoded.
 * Photos are Unsplash-licensed stock (credited on the page), never the
 * league's or teams' own.
 */
export default function ShowcaseHome() {
  const { ready, db, matches, events } = usePublished();
  const { league, season } = useActiveLeague();
  const [tab, setTab] = useState<"upcoming" | "results">("upcoming");

  if (!ready) return <ShowcaseSkeleton />;

  const team = (id: string) => db.teams.find((t) => t.id === id);
  const teamName = (id: string) => team(id)?.name ?? "TBD";
  const teamShort = (id: string) => team(id)?.shortName ?? teamName(id);
  const setsLine = (m: Match) => {
    const s = setTally(m);
    return `${s.home}–${s.away}`;
  };

  // ---- what is coming, and what has happened ----
  const now = Date.now();
  const today = localDateISO(now);
  const upcoming = upcomingFixtures(db.matches, now);
  const nextFixture = upcoming[0] ?? null;
  const nextVenue = nextFixture
    ? db.venues.find((v) => v.id === nextFixture.venueId)
    : undefined;
  const fixtureDays = groupByDay(upcoming.slice(0, 6), today);
  const results = latestResults(matches);
  const latest = results[0];
  const table = standings(matches);

  // ---- derived from published events only (empty until scored courtside) ----
  const seasonLines = lines(db.players, events);
  const star = topBy(seasonLines, "contribution");
  const starPlayer = star && db.players.find((p) => p.id === star.playerId);

  const ticker: TickerItem[] = results.slice(0, 8).map((m) => {
    const ls = lines(db.players, events.filter((e) => e.matchId === m.id));
    const top = topBy(ls, "points");
    const topName = top && db.players.find((p) => p.id === top.playerId)?.fullName;
    return {
      tag: "FT",
      text: `${teamShort(m.homeTeamId)} ${setsLine(m)} ${teamShort(m.awayTeamId)}`,
      detail: topName && top ? `${topName} ${top.points} pts` : undefined,
    };
  });

  const recordBanners = (
    [
      ["points", "Most points, one match"],
      ["aces", "Most aces, one match"],
      ["superDigs", "Most super digs, one match"],
      ["blocks", "Most blocks, one match"],
    ] as Array<[RecordStat, string]>
  ).flatMap(([stat, label]) => {
    const r = seasonRecord(stat, events);
    if (!r) return [];
    const p = db.players.find((pl) => pl.id === r.playerId);
    return [{ label, value: String(r.value), sub: p?.fullName }];
  });

  const numbers = tilesWithData([
    { n: db.teams.length, label: "Teams" },
    { n: matches.length, label: "Matches played" },
    { n: upcoming.length, label: "Still to play" },
    {
      n: matches.reduce(
        (s, m) => s + m.setScores.reduce((x, ss) => x + ss.homePoints + ss.awayPoints, 0),
        0,
      ),
      label: "Points scored",
    },
    { n: seasonLines.reduce((s, l) => s + l.aces, 0), label: "Service aces" },
  ]);

  const embeds = INSTAGRAM_POSTS.map(instagramEmbedUrl).filter((u): u is string => u !== null);

  const wordmark = league?.name ?? "Volleytics";
  const words = wordmark.trim().split(/\s+/);
  const lead = words.slice(0, -1).join(" ");
  const accent = words[words.length - 1];
  const seasonText = season ? seasonLabel(season.name) : null;

  return (
    <div className="overflow-x-clip">
      {/* ============ HERO: photo, what is next or live, latest result ============ */}
      <section className="relative -mt-20 overflow-hidden md:min-h-[92svh]">
        {/* A band on phones; the whole hero from md up. Mirrored so the
            reaching arm and the ball sit above the text, not behind it. */}
        <div className="relative h-[40svh] md:absolute md:inset-0 md:h-auto">
          <Image
            src={heroPhoto}
            alt=""
            priority
            placeholder="blur"
            fill
            sizes="100vw"
            className="-scale-x-100 object-cover object-[70%_30%]"
          />
          <div aria-hidden className="hero-photo-shade absolute inset-0" />
        </div>

        <div className="relative z-10 mx-auto -mt-24 grid max-w-6xl gap-6 px-4 pb-24 md:mt-0 md:min-h-[92svh] md:grid-cols-[1.25fr_1fr] md:items-end md:gap-12 md:px-8 md:pb-28 md:pt-36">
          <div className="hero-rise">
            <p
              className="data-type mb-4 text-[11px] font-semibold uppercase tracking-[0.4em]"
              style={{ color: "var(--brand-flood)" }}
            >
              {seasonText ?? "Professional volleyball"}
              {nextVenue ? ` · ${nextVenue.name}` : ""}
            </p>
            <h1 className="hero-type text-[clamp(2.4rem,8vw,7rem)] leading-[0.9] text-ink">
              {lead && <span className="block">{lead}</span>}
              <span className="block text-accent drop-shadow-[0_0_40px_var(--glow-accent)]">
                {accent}
              </span>
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-ink/85 sm:mt-5 sm:text-base">
              Every result, fixture and table{seasonText ? ` of ${seasonText}` : ""}, updated the
              moment a match ends.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <LinkButton href="#fixtures" className="min-w-32">
                Fixtures
              </LinkButton>
              <LinkButton href="#table" variant="ghost" className="min-w-32">
                Table
              </LinkButton>
            </div>
          </div>

          <div className="hero-rise hero-rise--late md:w-[400px] md:justify-self-end">
            <HomeMatchCard next={nextFixture} nextVenue={nextVenue} latest={latest} teams={db.teams} />
          </div>
        </div>

        <p className="absolute bottom-14 right-4 z-10 hidden text-[10px] text-dim md:block md:right-8">
          Photo: Daniil Kazorin / Unsplash
        </p>
        {ticker.length > 0 && (
          <div className="absolute inset-x-0 bottom-0 z-10">
            <BroadcastTicker items={ticker} />
          </div>
        )}
      </section>

      {/* ============ LIVE NOW: the court view, only while a match is live ============ */}
      <LiveNow />

      {/* ============ FIXTURES AND RESULTS ============ */}
      {(upcoming.length > 0 || results.length > 0) && (
        <section id="fixtures" className="relative scroll-mt-20 overflow-hidden border-b border-line">
          <Image
            src={courtPhoto}
            alt=""
            fill
            sizes="100vw"
            placeholder="blur"
            className="object-cover opacity-[0.1]"
          />
          <div className="relative mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-20">
            {/* Phones get one list at a time; from md up, side by side. */}
            <div role="tablist" aria-label="Fixtures and results" className="mb-8 flex gap-2 md:hidden">
              {(
                [
                  ["upcoming", "Upcoming"],
                  ["results", "Results"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  onClick={() => setTab(key)}
                  className={`rounded-full px-5 py-2 text-sm font-bold transition-colors ${
                    tab === key ? "bg-accent text-accent-ink" : "border border-line text-dim"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid gap-12 md:grid-cols-2">
              <div className={tab === "upcoming" ? "" : "hidden md:block"}>
                <Kicker index="01">Upcoming</Kicker>
                <h2 className="hero-type text-4xl sm:text-5xl">Fixtures</h2>
                {upcoming.length === 0 ? (
                  <p className="mt-6 text-sm text-dim">No fixtures scheduled right now.</p>
                ) : (
                  fixtureDays.map((g) => (
                    <div key={g.dateISO} className="mt-6">
                      <p className="data-type text-[11px] font-semibold uppercase tracking-[0.3em] text-accent">
                        {g.label}
                      </p>
                      <ul className="card-premium mt-2 divide-y divide-line/60 rounded-2xl">
                        {g.items.map((m) => (
                          <li key={m.id} className="flex items-center gap-4 px-4 py-3.5">
                            <span className="data-type tnum w-12 shrink-0 text-sm text-dim">
                              {m.time ? m.time.slice(0, 5) : "TBC"}
                            </span>
                            <span className="min-w-0 flex-1 font-semibold">
                              <span className="block sm:hidden">
                                <span className="block truncate">{teamName(m.homeTeamId)}</span>
                                <span className="block truncate">{teamName(m.awayTeamId)}</span>
                              </span>
                              <span className="hidden truncate sm:block">
                                {teamName(m.homeTeamId)} <span className="text-dim">v</span>{" "}
                                {teamName(m.awayTeamId)}
                              </span>
                            </span>
                            {m.matchNo && (
                              <span className="data-type shrink-0 text-[10px] uppercase tracking-wider text-dim">
                                M{m.matchNo}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                )}
                <Link
                  href="/matches#upcoming"
                  className="data-type mt-6 inline-block text-[11px] font-semibold uppercase tracking-[0.25em] text-accent"
                >
                  Full schedule →
                </Link>
              </div>

              <div className={tab === "results" ? "" : "hidden md:block"}>
                <Kicker index="02">Latest</Kicker>
                <h2 className="hero-type text-4xl sm:text-5xl">Results</h2>
                {results.length === 0 ? (
                  <p className="mt-6 text-sm text-dim">No results yet this season.</p>
                ) : (
                  <ul className="card-premium mt-6 divide-y divide-line/60 rounded-2xl">
                    {results.slice(0, 5).map((m) => (
                      <li key={m.id}>
                        <Link href={`/matches/${m.id}`} className="group flex items-center gap-4 px-4 py-3.5">
                          <span className="data-type w-20 shrink-0 text-[11px] uppercase tracking-wider text-dim">
                            {groupByDay([m], today)[0].label}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold sm:hidden">
                              {(["home", "away"] as const).map((side) => (
                                <span key={side} className="flex justify-between gap-3">
                                  <span className="truncate">
                                    {teamName(side === "home" ? m.homeTeamId : m.awayTeamId)}
                                  </span>
                                  <span className="stat-display tnum text-accent">{setTally(m)[side]}</span>
                                </span>
                              ))}
                            </span>
                            <span className="hidden truncate font-semibold sm:block">
                              {teamName(m.homeTeamId)}{" "}
                              <span className="stat-display tnum text-accent">{setsLine(m)}</span>{" "}
                              {teamName(m.awayTeamId)}
                            </span>
                            <span className="tnum mt-0.5 block text-xs text-dim">
                              {m.setScores
                                .filter((s) => s.homePoints + s.awayPoints > 0)
                                .map((s) => `${s.homePoints}–${s.awayPoints}`)
                                .join(" · ")}
                            </span>
                          </span>
                          <span
                            aria-hidden
                            className="text-accent transition-transform group-hover:translate-x-1"
                          >
                            →
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                <Link
                  href="/matches"
                  className="data-type mt-6 inline-block text-[11px] font-semibold uppercase tracking-[0.25em] text-accent"
                >
                  All results →
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ============ THE TABLE: every team ============ */}
      {table.length > 0 && (
        <section id="table" className="relative scroll-mt-20 overflow-hidden border-b border-line bg-raise">
          <div className="relative mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-20">
            <Reveal>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <Kicker index="03">The table</Kicker>
                  <h2 className="hero-type text-4xl sm:text-6xl">
                    Every point <span className="text-accent">counts</span>
                  </h2>
                </div>
                <Magnetic className="hidden sm:block">
                  <LinkButton href="/team" variant="ghost">
                    All teams →
                  </LinkButton>
                </Magnetic>
              </div>
            </Reveal>

            <Reveal delay={100}>
              <div className="card-premium mt-10 overflow-hidden rounded-3xl p-1 sm:p-2">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">League table</caption>
                  <thead>
                    <tr className="data-type text-[10px] uppercase tracking-[0.25em] text-dim">
                      <th scope="col" className="w-10 px-3 py-3 sm:w-14 sm:px-4">#</th>
                      <th scope="col" className="px-3 py-3 sm:px-4">Team</th>
                      <th scope="col" className="px-2 py-3 text-center sm:px-4">P</th>
                      <th scope="col" className="px-2 py-3 text-center sm:px-4">W</th>
                      <th scope="col" className="px-2 py-3 text-center sm:px-4">L</th>
                      <th scope="col" className="hidden px-4 py-3 text-center sm:table-cell">Sets</th>
                      <th scope="col" className="px-3 py-3 text-right sm:px-4">Pts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {table.map((r) => (
                      <tr key={r.teamId} className="border-t border-line/60">
                        <td className="stat-display px-3 py-3 font-extrabold text-dim sm:px-4">{r.rank}</td>
                        <td className="px-3 py-3 font-semibold sm:px-4">{teamName(r.teamId)}</td>
                        <td className="tnum px-2 py-3 text-center sm:px-4">{r.played}</td>
                        <td className="tnum px-2 py-3 text-center text-ok sm:px-4">{r.won}</td>
                        <td className="tnum px-2 py-3 text-center text-err sm:px-4">{r.lost}</td>
                        <td className="tnum hidden px-4 py-3 text-center text-dim sm:table-cell">
                          {r.setsWon}–{r.setsLost}
                        </td>
                        <td className="stat-display tnum px-3 py-3 text-right text-lg font-extrabold text-accent sm:px-4">
                          {r.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Reveal>
          </div>
        </section>
      )}

      {/* ============ PHOTO BAND: the season in numbers ============ */}
      {numbers.length > 0 && (
        <section className="relative overflow-hidden border-b border-line">
          <Image
            src={crowdPhoto}
            alt=""
            fill
            sizes="100vw"
            placeholder="blur"
            className="object-cover object-[50%_35%]"
          />
          <div aria-hidden className="band-shade absolute inset-0" />
          <div className="relative mx-auto max-w-6xl px-4 py-24 md:px-8 md:py-32">
            <Reveal>
              <h2 className="hero-type text-4xl sm:text-6xl">
                {db.teams.length} teams. <span className="text-accent">One title.</span>
              </h2>
            </Reveal>
            <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {numbers.slice(0, 4).map((s, i) => (
                <Reveal key={s.label} delay={i * 80}>
                  <div className="hero-card rounded-2xl px-4 py-6 text-center">
                    <p className="led text-5xl font-semibold sm:text-6xl">
                      <CountUp value={s.n} />
                    </p>
                    <p className="data-type mt-3 text-[10px] uppercase tracking-[0.3em] text-ink/70">
                      {s.label}
                    </p>
                  </div>
                </Reveal>
              ))}
            </div>
            <p className="mt-6 text-[10px] text-dim">Photo: Daniil Kazorin / Unsplash</p>
          </div>
        </section>
      )}

      {/* ============ LATEST FROM THE LEAGUE: embedded Instagram posts ============ */}
      {embeds.length > 0 && (
        <section className="border-b border-line">
          <div className="mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-20">
            <Kicker index="04">From Instagram</Kicker>
            <h2 className="hero-type text-4xl sm:text-5xl">
              Latest from <span className="text-accent">the league</span>
            </h2>
            <div className="mt-8 flex snap-x gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-4 lg:overflow-visible">
              {embeds.map((src) => (
                <iframe
                  key={src}
                  src={src}
                  title="Instagram post"
                  loading="lazy"
                  scrolling="no"
                  className="h-[540px] w-[300px] shrink-0 snap-start rounded-2xl border border-line bg-white lg:w-full"
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ============ PLAYER OF THE SEASON: once matches are scored courtside ============ */}
      {starPlayer && star && (
        <section className="relative overflow-hidden border-b border-line">
          <div aria-hidden className="absolute inset-0">
            <div
              className="light-cone light-cone--accent left-[58%] -translate-x-1/2"
              style={{ ["--beam-r" as string]: "0deg" }}
            />
          </div>
          <Parallax
            speed={-0.4}
            className="pointer-events-none absolute -right-6 top-1/2 -translate-y-1/2 select-none"
          >
            <span aria-hidden className="hero-type hero-outline text-[38vw] leading-none lg:text-[28rem]">
              {starPlayer.jerseyNo ?? "—"}
            </span>
          </Parallax>

          <div className="relative mx-auto max-w-6xl px-4 py-24 md:px-8">
            <Reveal>
              <Kicker index="05">Player of the season</Kicker>
            </Reveal>
            <Reveal delay={90}>
              <h2 className="hero-type text-6xl leading-[0.88] sm:text-8xl">
                {starPlayer.fullName.split(" ")[0]}
                <span className="block text-accent">
                  {starPlayer.fullName.split(" ").slice(1).join(" ")}
                </span>
              </h2>
            </Reveal>
            <Reveal delay={170}>
              <p className="data-type mt-4 text-[11px] uppercase tracking-[0.25em] text-dim">
                #{starPlayer.jerseyNo ?? "—"} ·{" "}
                {starPlayer.position ? POSITION_LABEL[starPlayer.position] : "Not listed"} ·{" "}
                {teamName(starPlayer.teamId)}
                {starPlayer.heightCm ? ` · ${starPlayer.heightCm} cm` : ""}
              </p>
            </Reveal>
            <Reveal delay={260}>
              <div className="mt-9 flex flex-wrap gap-3">
                {[
                  { n: String(star.points), label: "Points" },
                  {
                    n: star.successRate === null ? "N/A" : `${Math.round(star.successRate)}%`,
                    label: "Success",
                  },
                  { n: String(star.contribution), label: "Impact" },
                ].map((c) => (
                  <div key={c.label} className="lower-third px-5 py-3 pr-8">
                    <p className="stat-display tnum text-3xl font-extrabold text-accent">{c.n}</p>
                    <p className="data-type text-[9px] uppercase tracking-[0.3em] text-dim">{c.label}</p>
                  </div>
                ))}
              </div>
            </Reveal>
            <Reveal delay={340}>
              <div className="mt-9">
                <Magnetic>
                  <LinkButton href={`/players/${starPlayer.id}`} variant="ghost" className="min-w-44">
                    Full profile →
                  </LinkButton>
                </Magnetic>
              </div>
            </Reveal>
          </div>
        </section>
      )}

      {/* ============ RECORDS: once matches are scored courtside ============ */}
      {recordBanners.length > 0 && (
        <section className="relative overflow-hidden border-b border-line">
          <div className="mx-auto max-w-6xl px-4 pb-24 pt-4 md:px-8">
            <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
              {recordBanners.slice(0, 4).map((b, i) => (
                <RafterBanner key={b.label} title={b.label} value={b.value} sub={b.sub} delay={i * 140} />
              ))}
            </div>
            <Reveal delay={200}>
              <div className="mt-14 text-center">
                <h2 className="hero-type text-4xl sm:text-6xl">
                  History is <span className="text-accent">kept overhead</span>
                </h2>
                <p className="mx-auto mt-4 max-w-md text-sm text-dim">
                  Single-match records, computed live from the season’s events. Break one
                  courtside and it hangs here the same night.
                </p>
              </div>
            </Reveal>
          </div>
        </section>
      )}

      {/* ============ EMPTY STATE: a brand-new platform ============ */}
      {matches.length === 0 && !nextFixture && (
        <section className="border-b border-line">
          <div className="mx-auto max-w-6xl px-4 py-24 text-center md:px-8">
            <Reveal>
              <h2 className="hero-type text-4xl sm:text-6xl">
                The season <span className="text-accent">starts here</span>
              </h2>
              <p className="mx-auto mt-4 max-w-md text-sm text-dim">
                No published matches yet. Set up your league, teams and fixtures in the console.
                Results appear here the moment they’re published.
              </p>
              <div className="mt-8">
                <Magnetic className="inline-block">
                  <LinkButton href="/console" className="min-w-44">
                    Open the Console →
                  </LinkButton>
                </Magnetic>
              </div>
            </Reveal>
          </div>
        </section>
      )}
    </div>
  );
}
