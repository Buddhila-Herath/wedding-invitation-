import { hashInvitationToken } from "@/lib/guests/token";
import { connectToDatabase } from "@/lib/server/mongodb";
import Guest from "@/models/Guest";
import Wedding from "@/models/Wedding";

/** Only the site's names or title, date and share image: never anything about the guest. */
export async function getInvitationPreview(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  await connectToDatabase();
  const guest = await Guest.findOne({ invitationTokenHash: hashInvitationToken(token), invitationStatus: "active" }).select("weddingId").lean<{ weddingId?: string }>();
  if (!guest) return null;
  return Wedding.findById(guest.weddingId ?? "primary").select("eventType groomName brideName eventTitle hostName weddingDate eventDate content.site.shareImageUrl content.hero.imageUrl")
    .lean<{ eventType?: string; groomName?: string; brideName?: string; eventTitle?: string; hostName?: string; weddingDate?: string; eventDate?: string; content?: { site?: { shareImageUrl?: string }; hero?: { imageUrl?: string } } }>();
}
