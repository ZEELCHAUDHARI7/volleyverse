"use client";

import { ErrorRecovery } from "@/components/error-recovery";

/**
 * Any page that throws, below the root layout. Replaces Next's bare
 * "Application error" screen with a Reload button, and reloads by itself
 * once on stale code after a deploy (see ErrorRecovery).
 */
export default function RouteError({ error }: { error: Error & { digest?: string } }) {
  return <ErrorRecovery error={error} />;
}
