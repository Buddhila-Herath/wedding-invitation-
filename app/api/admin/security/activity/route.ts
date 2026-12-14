import { NextResponse } from "next/server";
import { AUDIT_GROUPS, type AuditGroup } from "@/lib/audit-groups";
import { jsonError, requireAdmin } from "@/lib/server/http";
import { dateRange, pageOf } from "@/lib/server/listing";
import { connectToDatabase } from "@/lib/server/mongodb";
import AuditEvent from "@/models/AuditEvent";

const PAGE_SIZE = 50;

type Row = { _id: unknown; at: Date; actor: string; action: string; outcome: string; ip?: string; detail?: string };

/** Activity records, newest first, one page at a time, filtered by group, result and date. */
export async function GET(request: Request) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const params = new URL(request.url).searchParams;
    const group = params.get("group") ?? "";
    const outcome = params.get("outcome");
    const at = dateRange(params);
    const page = pageOf(params);
    const filter = {
      ...(Object.hasOwn(AUDIT_GROUPS, group) && { action: { $in: [...AUDIT_GROUPS[group as AuditGroup].actions] } }),
      ...((outcome === "success" || outcome === "failure" || outcome === "blocked") && { outcome }),
      ...(at && { at }),
    };
    await connectToDatabase();
    const [events, total] = await Promise.all([
      AuditEvent.find(filter).sort({ at: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean<Row[]>(),
      AuditEvent.countDocuments(filter),
    ]);
    return NextResponse.json({ success: true, data: {
      events: events.map(({ _id, at, actor, action, outcome, ip, detail }) => ({ id: String(_id), at, actor, action, outcome, ip, detail })),
      page, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)), total,
    } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Reading security activity failed:", error);
    return jsonError("Unable to load activity.", 500);
  }
}
