import type { SyncStatus } from "../repository";

/**
 * Should League Setup offer the old demo loaders (PVL 2025 roster, U21
 * Guardians Trophy)? Only in local test mode. Against the live database they
 * are a hazard: the U21 loader can delete same-named Season 5 teams, and the
 * PVL 2025 loader adds old clubs beside the real ones. The Season 5 loader
 * stays everywhere: a second click there adds nothing.
 */
export function demoLoadersShown(status: SyncStatus): boolean {
  return status === "local";
}
