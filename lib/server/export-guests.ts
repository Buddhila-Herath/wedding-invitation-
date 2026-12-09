import { connectToDatabase } from "@/lib/server/mongodb";
import { csvCell } from "@/lib/guests/csv";
import { guestWeddingFilter } from "@/lib/guests/scope";
import Guest from "@/models/Guest";

/** The guest list with replies as a file Excel opens. The caller has checked access to the wedding. */
export async function exportGuests(weddingId: string) {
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
}
