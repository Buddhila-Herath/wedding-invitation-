import { connectToDatabase } from "@/lib/server/mongodb";
import { csvCell } from "@/lib/guests/csv";
import { guestWeddingFilter } from "@/lib/guests/scope";
import { jsonError, requireAdmin } from "@/lib/server/http";
import Guest from "@/models/Guest";

export async function GET(request: Request) {
  const weddingId = new URL(request.url).searchParams.get("weddingId") ?? "primary";
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    if (!/^[A-Za-z0-9-]{1,80}$/.test(weddingId)) return jsonError("Invalid wedding ID.", 400);
    await connectToDatabase();
    const guests = await Guest.find(guestWeddingFilter(weddingId)).sort({ primaryGuestName: 1 }).lean();
    const rows = [
      ["Name", "Second name / family", "Type", "Email", "Phone", "Invitation", "Reply", "People attending", "Message"],
      ...guests.map((guest) => [
        guest.primaryGuestName, guest.secondaryGuestName ?? guest.familyName, guest.guestType, guest.email, guest.phone,
        guest.invitationStatus, guest.rsvpStatus ?? "pending", guest.rsvpCount ?? 0, guest.rsvpMessage,
      ]),
    ];
    // The byte-order mark lets Excel read non-English names correctly.
    return new Response("\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="guest-list.csv"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Exporting guests failed:", error);
    return jsonError("Unable to export guests.", 500);
  }
}
