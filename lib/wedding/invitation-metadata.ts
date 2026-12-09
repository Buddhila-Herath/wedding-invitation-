import { hashInvitationToken } from "@/lib/guests/token";
import { connectToDatabase } from "@/lib/server/mongodb";
import Guest from "@/models/Guest";
import Wedding from "@/models/Wedding";

/** Only the couple's names, date and share image: never anything about the guest. */
export async function getInvitationPreview(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  await connectToDatabase();
  const guest = await Guest.findOne({ invitationTokenHash: hashInvitationToken(token), invitationStatus: "active" }).select("weddingId").lean<{ weddingId?: string }>();
  if (!guest) return null;
  return Wedding.findById(guest.weddingId ?? "primary").select("groomName brideName weddingDate content.site.shareImageUrl content.hero.imageUrl")
    .lean<{ groomName: string; brideName: string; weddingDate?: string; content?: { site?: { shareImageUrl?: string }; hero?: { imageUrl?: string } } }>();
}
