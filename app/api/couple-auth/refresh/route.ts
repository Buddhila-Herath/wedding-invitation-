import { NextResponse } from "next/server";
import { dropCoupleCookies, refreshCoupleSession } from "@/lib/server/couple-auth";
import { getAppUrl } from "@/lib/server/app-url";
import { jsonError, verifySameOrigin } from "@/lib/server/http";
import { allowRequest } from "@/lib/server/rate-limit";

/** For the dashboard's own requests: swap the refresh token for fresh tokens. */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    if (!await allowRequest("couple-refresh", 60, 15 * 60_000)) return jsonError("Too many attempts. Try again later.", 429);
    if (await refreshCoupleSession()) return NextResponse.json({ success: true });
    await dropCoupleCookies();
    return jsonError("Please sign in again.", 401);
  } catch (error) {
    console.error("Refreshing the couple session failed:", error);
    return jsonError("Unable to refresh the session.", 500);
  }
}

/** For page loads: refresh, then go back to the couple page that was asked for. */
export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams.get("next") ?? "";
  const next = /^\/couple\/(dashboard(\/[A-Za-z0-9._~-]*)*|custom(\?path=(build|template|website))?)$/.test(asked) ? asked : "/couple/dashboard";
  const origin = getAppUrl(request).origin;
  try {
    if (await allowRequest("couple-refresh", 60, 15 * 60_000) && await refreshCoupleSession()) return NextResponse.redirect(new URL(next, origin));
    await dropCoupleCookies();
  } catch (error) {
    console.error("Refreshing the couple session failed:", error);
  }
  return NextResponse.redirect(new URL("/couple/login", origin));
}
