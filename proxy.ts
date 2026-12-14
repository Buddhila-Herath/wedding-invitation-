import { NextResponse, type NextRequest } from "next/server";

/**
 * Every page gets a policy where scripts run only if they carry this request's one-time nonce,
 * so injected script (XSS) cannot run. Pages are rendered per request for this reason (see app/layout.tsx).
 */
export function proxy(request: NextRequest) {
  // A broken %-sequence (such as %ff) makes the framework fail with a 500; answer as not found instead.
  // API routes are left out of this proxy on purpose: running it there makes it buffer request bodies,
  // which defeats the size cut-off in lib/server/http.ts.
  try {
    decodeURIComponent(request.nextUrl.pathname);
  } catch {
    return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  // React's development tools need eval; production does not.
  const dev = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://images.unsplash.com https://tile.openstreetmap.org https://*.tile.openstreetmap.org",
    "font-src 'self' data:",
    `connect-src 'self' https://nominatim.openstreetmap.org https://photon.komoot.io${realtimeSources()}${errorReportSource()}`,
    "media-src 'self' blob:",
    // Venue maps: OpenStreetMap when a pin is set, otherwise Google's map embed for the venue name.
    "frame-src https://www.openstreetmap.org https://www.google.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  // A signed-in admin or account may see hidden template previews: never keep those in a browser or offline cache.
  if (request.nextUrl.pathname.startsWith("/templates/") && request.cookies.getAll().some(({ name }) => /wedding_(admin|couple)_(access|refresh)$/.test(name))) {
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Offline-Cache", "no");
  }
  return response;
}

/** The live-notification service the dashboards may connect to (see lib/server/realtime). Kept inline: the proxy runs before the app. */
function realtimeSources() {
  const kind = (process.env.REALTIME_PROVIDER ?? "").trim().toLowerCase();
  if (kind === "ably") return " https://realtime.ably.io";
  if (kind !== "ws") return "";
  const url = process.env.REALTIME_PUBLIC_URL?.trim() || process.env.REALTIME_SERVER_URL?.trim();
  try {
    return url ? ` ${new URL(url.replace(/^http/, "ws")).origin}` : "";
  } catch {
    return "";
  }
}

/** Where browsers send error reports, when alerts are on. */
function errorReportSource() {
  try {
    const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();
    return dsn ? ` ${new URL(dsn).origin}` : "";
  } catch {
    return "";
  }
}

export const config = {
  matcher: [{
    source: "/((?!api|_next/static|_next/image|favicon.ico).*)",
    missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }],
  }],
};
