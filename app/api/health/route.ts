import { NextResponse } from "next/server";

/** Liveness check for uptime monitors. Reveals nothing about the system. */
export function GET() {
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
