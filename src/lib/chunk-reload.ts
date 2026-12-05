/**
 * WHEN THE ERROR PAGE RELOADS BY ITSELF.
 *
 * After a deploy, a browser still running the old page can ask for a code
 * chunk that has changed or timed out. Webpack throws a ChunkLoadError, and
 * the only cure is a fresh page load, which the visitor has no reason to
 * think of. So on that error, and that error only, the error page reloads
 * once by itself. It remembers when it did (sessionStorage, RELOAD_KEY) and
 * will not do it again within RELOAD_WINDOW_MS: a file that is truly gone
 * would otherwise reload forever. Any other error shows the page and its
 * Reload button, and waits for the visitor.
 */

/** sessionStorage key: when the error page last reloaded by itself (epoch ms). */
export const RELOAD_KEY = "volleytics:chunk-reload-at";

/** At most one automatic reload per this many milliseconds. */
export const RELOAD_WINDOW_MS = 60_000;

/**
 * Could this error be cured by loading the current code? Webpack names its
 * chunk failures; a failed dynamic import has a different message in each
 * browser (Chrome, Firefox, Safari).
 */
const STALE_CODE =
  /Loading (CSS )?chunk [\w-]+ failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i;

export function isChunkLoadError(error: unknown): boolean {
  if (error === null || typeof error !== "object") return false;
  const { name, message } = error as { name?: unknown; message?: unknown };
  if (name === "ChunkLoadError") return true;
  return typeof message === "string" && STALE_CODE.test(message);
}

/** Reload by itself? Only for stale code, and not if it just did. */
export function shouldAutoReload(error: unknown, lastReloadAt: number | null, now: number): boolean {
  if (!isChunkLoadError(error)) return false;
  return lastReloadAt === null || now - lastReloadAt > RELOAD_WINDOW_MS;
}

/** The remembered reload time, or null for anything that is not one. */
export function readReloadAt(raw: string | null): number | null {
  if (raw === null || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}
