import { COLLECT_NOTHING, SENTRY_DSN, scrubReport } from "@/lib/monitoring";

// Loaded only when alerts are switched on, so visitors download nothing extra otherwise.
if (SENTRY_DSN) {
  void import("@sentry/nextjs").then((Sentry) => Sentry.init({
    dsn: SENTRY_DSN,
    tracesSampleRate: 0,
    dataCollection: COLLECT_NOTHING,
    beforeBreadcrumb: () => null,
    beforeSend: (event) => scrubReport(event),
  }));
}
