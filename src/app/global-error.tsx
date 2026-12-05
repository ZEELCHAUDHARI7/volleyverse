"use client";

import "./globals.css";
import { ErrorRecovery } from "@/components/error-recovery";

/**
 * The last resort: an error in the root layout itself, which error.tsx sits
 * inside and so cannot catch. It replaces the whole document, so it brings
 * its own <html> and <body>. The inline colours keep it readable even if the
 * stylesheet is what failed to load.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en">
      <body style={{ backgroundColor: "#030509", color: "#f4f7fd" }}>
        <ErrorRecovery error={error} />
      </body>
    </html>
  );
}
