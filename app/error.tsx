"use client";

import { useEffect } from "react";
import { SENTRY_DSN } from "@/lib/monitoring";

/** One page failed to draw. The rest of the site still works, and trying again often fixes it. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    if (SENTRY_DSN) void import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error));
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-4 py-12 text-[#29251F]">
      <section className="w-full max-w-md rounded-3xl border border-[#D4AF37]/25 bg-white p-8 text-center shadow-[0_24px_80px_-32px_rgba(47,39,24,0.3)]" role="alert">
        <h1 className="font-serif text-3xl">Something went wrong</h1>
        <p className="mt-3 text-sm leading-6 text-[#70695D]">This page could not be shown. Your information is safe. Please try again, and contact us if it keeps happening.</p>
        <button className="mt-6 rounded-full bg-[#302B22] px-6 py-2.5 text-sm text-white" onClick={() => retry()} type="button">Try again</button>
      </section>
    </main>
  );
}
