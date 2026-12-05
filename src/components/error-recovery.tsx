"use client";

import { useEffect, useState } from "react";
import { Button, LinkButton } from "@/components/ui";
import { RELOAD_KEY, readReloadAt, shouldAutoReload } from "@/lib/chunk-reload";

/**
 * What a visitor sees when a page breaks, in place of Next's bare
 * "Application error" screen: what happened, a Reload button and a way home.
 *
 * Stale code after a deploy (a ChunkLoadError) is cured by a fresh load, so
 * that one error reloads the page by itself, at most once a minute
 * (chunk-reload.ts). If sessionStorage cannot remember the reload, it does
 * not reload at all: an unremembered reload could loop.
 */
export function ErrorRecovery({ error }: { error: Error & { digest?: string } }) {
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    console.error(error);
    let last: number | null = null;
    try {
      last = readReloadAt(window.sessionStorage.getItem(RELOAD_KEY));
    } catch {
      return; // no storage, no memory of a reload, so no automatic reload
    }
    if (!shouldAutoReload(error, last, Date.now())) return;
    try {
      window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    } catch {
      return;
    }
    setReloading(true);
    window.location.reload();
  }, [error]);

  const reload = () => {
    setReloading(true);
    window.location.reload();
  };

  return (
    <div className="court-lines grain relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-16 sm:px-8">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="orb orb-accent left-[-10%] top-[-20%] h-[420px] w-[420px]" />
        <div className="orb orb-violet bottom-[-25%] right-[-8%] h-[380px] w-[380px]" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="card-premium rounded-2xl p-6 sm:p-8" role="alert">
          <span className="text-[11px] font-bold uppercase tracking-[0.28em] text-accent">
            {reloading ? "Reloading" : "Error"}
          </span>
          <h1 className="stat-display mt-3 text-3xl font-extrabold uppercase tracking-wide text-ink">
            {reloading ? "Loading the latest version" : "Something went wrong"}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-dim">
            {reloading
              ? "The site was just updated. One moment while the page reloads."
              : // True of every write: the sync queue and the scorer's state
                // are saved to the browser before anything is sent.
                "This page hit a problem. Reloading usually fixes it, especially right after the site has been updated. Points and changes already recorded are kept."}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button onClick={reload} disabled={reloading}>
              ↻ Reload page
            </Button>
            <LinkButton href="/" variant="ghost">
              Go to the home page
            </LinkButton>
          </div>
          {error.digest && (
            <p className="mt-4 text-[11px] text-dim">
              Reference: <span className="data-type">{error.digest}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
