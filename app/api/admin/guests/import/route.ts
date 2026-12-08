import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { getAppUrl } from "@/lib/server/app-url";
import { createInvitationToken, hashInvitationToken } from "@/lib/guests/token";
import { parseCsv, rowsToGuests } from "@/lib/guests/import";
import { guestWeddingFilter } from "@/lib/guests/scope";
import { jsonError, readJson, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { guestInputSchema, type GuestInput } from "@/lib/validations/guest";
import Guest from "@/models/Guest";
import Wedding from "@/models/Wedding";

const MAX_ROWS = 300;

const keyOf = (guest: { primaryGuestName?: string | null; secondaryGuestName?: string | null; familyName?: string | null }) =>
  [guest.primaryGuestName, guest.secondaryGuestName ?? guest.familyName].map((value) => (value ?? "").trim().toLowerCase()).join("|");

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const body = await readJson(request);
    if (body.error) return body.error;
    const { weddingId = "primary", csv } = (body.data ?? {}) as Record<string, unknown>;
    if (typeof weddingId !== "string" || !/^[A-Za-z0-9-]{1,80}$/.test(weddingId)) return jsonError("Select a valid wedding site.", 400);
    if (typeof csv !== "string" || csv.length > 200_000) return jsonError("Choose a CSV file under 200 KB.", 400);

    const rows = rowsToGuests(parseCsv(csv));
    if (!rows) return jsonError('The first row needs column headings, including "Name".', 400);
    if (!rows.length) return jsonError("The file has no guests.", 400);
    if (rows.length > MAX_ROWS) return jsonError(`Import at most ${MAX_ROWS} guests at a time.`, 400);

    // Check every row first, so a mistake never leaves a half-imported list.
    const guests: GuestInput[] = [];
    const problems: string[] = [];
    rows.forEach((row, index) => {
      const parsed = guestInputSchema.safeParse(row);
      if (parsed.success) guests.push(parsed.data);
      else {
        const field = String(parsed.error.issues[0]?.path[0] ?? "guestType");
        const label: Record<string, string> = {
          guestType: "Type must be individual, couple or family",
          primaryGuestName: "Name is missing or too long",
          secondaryGuestName: "A couple needs a second name",
          email: "Email is not valid",
        };
        problems.push(`Row ${index + 2}: ${label[field] ?? `${field} is not valid`}.`);
      }
    });
    if (problems.length) return jsonError(`Nothing was imported. ${problems.slice(0, 5).join(" ")}`, 400);

    await connectToDatabase();
    if (!await Wedding.exists({ _id: weddingId })) return jsonError("Wedding site not found.", 404);
    const existing = await Guest.find(guestWeddingFilter(weddingId)).select("primaryGuestName secondaryGuestName familyName").lean();
    const seen = new Set(existing.map(keyOf));
    const baseUrl = getAppUrl(request);
    const created: { name: string; phone: string; invitationUrl: string }[] = [];
    const records = [];
    for (const guest of guests) {
      const key = keyOf(guest);
      if (seen.has(key)) continue;
      seen.add(key);
      const token = createInvitationToken();
      records.push({ ...guest, weddingId, invitationTokenHash: hashInvitationToken(token), invitationStatus: "active" });
      const second = "secondaryGuestName" in guest ? ` & ${guest.secondaryGuestName}` : "familyName" in guest && guest.familyName ? ` ${guest.familyName}` : "";
      created.push({ name: `${guest.primaryGuestName}${second}`, phone: guest.phone ?? "", invitationUrl: new URL(`/invite/${token}`, baseUrl).toString() });
    }
    if (records.length) await Guest.insertMany(records);
    return NextResponse.json({ success: true, data: { created, skipped: guests.length - created.length } }, { status: 201 });
  } catch (error) {
    console.error("Importing guests failed:", error);
    return jsonError("Unable to import guests.", 500);
  }
}
