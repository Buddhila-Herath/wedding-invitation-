"use client";

import { useEffect } from "react";
import { SENTRY_DSN } from "@/lib/monitoring";

/** Shown when a page cannot be drawn at all. It replaces the root layout, so it brings its own styling. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    if (SENTRY_DSN) void import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error));
  }, [error]);

  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "4rem 1rem" }}>
        <h1>Something went wrong</h1>
        <p>Please try again. If it keeps happening, contact us.</p>
        <button onClick={() => retry()} type="button">Try again</button>
      </body>
    </html>
  );
}
