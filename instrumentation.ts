import type { Instrumentation } from "next";
import { COLLECT_NOTHING, SENTRY_DSN, scrubReport } from "@/lib/monitoring";

export async function register() {
  if (!SENTRY_DSN || process.env.NEXT_RUNTIME !== "nodejs") return;
  const Sentry = await import("@sentry/nextjs");
  const { after } = await import("next/server");
  Sentry.init({
    dsn: SENTRY_DSN,
    tracesSampleRate: 0,
    dataCollection: COLLECT_NOTHING,
    // Routes catch their own errors and log them, so the log is where failures show.
    integrations: [Sentry.captureConsoleIntegration({ levels: ["error"] })],
    beforeBreadcrumb: () => null,
    beforeSend(event) {
      // A serverless function may be frozen after it answers: keep it awake until the report is sent.
      try {
        after(() => Sentry.flush(2000));
      } catch {
        // Not inside a request.
      }
      return scrubReport(event);
    },
  });
}

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (!SENTRY_DSN || process.env.NEXT_RUNTIME !== "nodejs") return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(error, request, context);
  await Sentry.flush(2000);
};
