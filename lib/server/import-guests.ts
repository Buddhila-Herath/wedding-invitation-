import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { getAppUrl } from "@/lib/server/app-url";
import { createInvitationToken, hashInvitationToken } from "@/lib/guests/token";
import { checkGuestCsv, guestKey } from "@/lib/guests/import-check";
import { guestWeddingFilter } from "@/lib/guests/scope";
import { jsonError } from "@/lib/server/http";
import Guest from "@/models/Guest";
import Wedding from "@/models/Wedding";

/**
 * How an import runs:
 * - "preview": check every row and report it, save nothing;
 * - "valid": add the good rows, leave out rows with problems (after the person confirmed the preview);
 * - "all" (default): add everything, or nothing if any row has a problem.
 */
export type ImportMode = "preview" | "valid" | "all";
export const importMode = (value: unknown): ImportMode => (value === "preview" || value === "valid" ? value : "all");

/** Adds a spreadsheet of guests. The caller has checked access to the wedding. */
export async function importGuests(request: Request, weddingId: string, csv: unknown, maxGuests = Infinity, mode: ImportMode = "all") {
  if (typeof csv !== "string" || csv.length > 200_000) return jsonError("Choose a CSV file under 200 KB.", 400);

  await connectToDatabase();
  if (!await Wedding.exists({ _id: weddingId })) return jsonError("Wedding site not found.", 404);
  const existing = await Guest.find(guestWeddingFilter(weddingId)).select("primaryGuestName secondaryGuestName familyName").lean();
  const checked = checkGuestCsv(csv, existing.map(guestKey));
  if ("error" in checked) return jsonError(checked.error, 400);
  const { rows } = checked;
  const problems = rows.filter((row) => row.status === "error");
  const ready = rows.filter((row) => row.status === "ok");
  const duplicates = rows.filter((row) => row.status === "duplicate").length;

  if (mode === "preview") {
    return NextResponse.json({
      success: true,
      data: {
        rows: rows.map(({ row, name, status, ...rest }) => ({ row, name, status, problem: "problem" in rest ? rest.problem : undefined })),
        ready: ready.length,
        problems: problems.length,
        duplicates,
        room: Number.isFinite(maxGuests) ? Math.max(0, maxGuests - existing.length) : null,
      },
    });
  }
  if (mode === "all" && problems.length) {
    return jsonError(`Nothing was imported. ${problems.slice(0, 5).map((row) => `Row ${row.row}: ${"problem" in row ? row.problem : ""}.`).join(" ")}`, 400);
  }
  if (!ready.length) return jsonError(problems.length ? "No rows can be imported. Fix the rows with problems and try again." : "Everyone in this file is already on the list.", 400);
  if (existing.length + ready.length > maxGuests) return jsonError("The guest list is full.", 409);

  const baseUrl = getAppUrl(request);
  const created: { name: string; phone: string; invitationUrl: string }[] = [];
  const records = ready.map((row) => {
    if (row.status !== "ok") throw new Error("unreachable");
    const token = createInvitationToken();
    created.push({ name: row.name, phone: row.guest.phone ?? "", invitationUrl: new URL(`/invite/${token}`, baseUrl).toString() });
    return { ...row.guest, weddingId, invitationTokenHash: hashInvitationToken(token), invitationStatus: "active" };
  });
  await Guest.insertMany(records);
  return NextResponse.json({ success: true, data: { created, skipped: duplicates, leftOut: problems.length } }, { status: 201 });
}
