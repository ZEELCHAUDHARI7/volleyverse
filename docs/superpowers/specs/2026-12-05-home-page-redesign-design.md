# Home page redesign

**Date:** 2026-12-05 · **Status:** built locally on `feat/home-page-redesign`, awaiting the owner's check before it ships.

## Why

The home page led with a full-screen animated wordmark. A fan who came to
find out when their team plays had to scroll past it, and got a 6-team table
of a 10-team league, a big "0" for service aces, and no schedule at all. The
owner asked for a page that "looks awesome", with volleyball photos so
visitors stay, and that answers fan questions first.

## Goals

- First screen: what is live or next (with a countdown), and the last result.
  On a phone too.
- Upcoming fixtures and latest results, one tap away.
- The full table, every team.
- A public schedule: every remaining fixture, grouped by day.
- Real photography.

## Non-goals and anti-goals

- No official PVL or team photos or logos: only freely licensed stock
  (Unsplash, credited on the page), the owner's own photos, or the
  league's posts through Instagram's own embed.
- No hand-typed numbers: every figure still derives from match records and
  StatEvents (CLAUDE.md core invariant).
- No tile that reads "0" because nothing was scored courtside yet.

## Approaches considered

1. **Photo hero with a match card (chosen).** Full-bleed photo with the
   league name on the left and a live/next-match card on the right, then
   fixtures and results side by side, the table, and a photo band of season
   numbers. It answers the questions on the first screen and keeps the
   broadcast look.
2. **Keep the animated wordmark hero, add sections below.** Least change,
   but the first screen still answers nothing.
3. **Dashboard-style grid, no hero.** Most information per pixel, but it
   loses the "looks awesome" brief and the photos.

## What was built

- `src/lib/home.ts` (tested in `home.test.mjs`): upcoming fixtures by
  kick-off, results newest first with same-day matches in kick-off order,
  Yesterday/Today/Tomorrow/weekday labels from the local date, the
  nonzero-tile filter, and an Instagram link check that only ever produces
  an `instagram.com/p|reel/<code>/embed` address.
- `src/components/home-match-card.tsx`: the hero card. Live score with set,
  sets and server while a match is live; otherwise the next fixture with a
  countdown; the last result underneath either way.
- `src/app/(showcase)/page.tsx`: the new layout. Spotlight and records stay
  conditional on courtside-scored events existing.
- `src/app/(showcase)/matches/page.tsx`: an Upcoming section (`#upcoming`)
  with every remaining fixture; the home page's "Full schedule" opens it.
- `src/lib/instagram-posts.ts`: post links for the "Latest from the league"
  strip. Empty means no strip; it stays hidden until links are added.
- `Reveal` (site-wide): 450 ms, shorter travel, no blur.
- Phones: full team names stacked on two lines instead of codes; the
  fixtures and results sit under two tabs.

## Left open

- Instagram post links: the owner sends them, then they go in
  `instagram-posts.ts`.
- Team colours and logos (needs the owner's or teams' permission).
