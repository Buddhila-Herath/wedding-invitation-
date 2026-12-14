/**
 * Error alerts through Sentry. Off until NEXT_PUBLIC_SENTRY_DSN is set. Guest links, emails and
 * phone numbers are removed before anything leaves the app: an invitation link opens without a password.
 */
export const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() || "";

/** Sentry collects none of this to begin with. */
export const COLLECT_NOTHING = { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false, databaseQueryData: false, stackFrameVariables: false };

export function redact(text: string) {
  return text
    .replace(/[^\s"'/@]+@[^\s"'/@]+\.[A-Za-z]{2,}/g, "[email]")
    .replace(/(?<![\w-])\+?\d[\d ()-]{7,}\d(?![\w-])/g, "[number]")
    // Guest tokens, record ids and other long random strings.
    .replace(/[A-Za-z0-9_-]{24,}/g, "[hidden]");
}

type Report = {
  message?: string;
  transaction?: string;
  exception?: { values?: { value?: string }[] };
  request?: { url?: string; method?: string };
  extra?: unknown;
  user?: unknown;
  breadcrumbs?: unknown;
  server_name?: string;
};

export function scrubReport<T extends Report>(report: T): T {
  if (report.message) report.message = redact(report.message);
  if (report.transaction) report.transaction = redact(report.transaction);
  for (const item of report.exception?.values ?? []) if (item.value) item.value = redact(item.value);
  // Only the method and the address without its query: no headers, cookies or body.
  if (report.request) report.request = { method: report.request.method, url: report.request.url && redact(report.request.url.split(/[?#]/)[0]) };
  delete report.extra;
  delete report.user;
  delete report.breadcrumbs;
  delete report.server_name;
  return report;
}
