import { hashInvitationToken } from "@/lib/guests/token";
import { connectToDatabase } from "@/lib/server/mongodb";
import { allowRequest } from "@/lib/server/rate-limit";
import Wedding from "@/models/Wedding";

/** The wedding a couple's private link belongs to, or null. */
export async function findCoupleWedding(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  // Per address; a couple's own use stays far below this.
  if (!await allowRequest("couple", 300, 60_000)) return null;
  await connectToDatabase();
  return Wedding.findOne({ coupleAccessHash: hashInvitationToken(token) }).select("groomName brideName templateId slug content.wishes.enabled").lean<{ _id: string; groomName: string; brideName: string; templateId?: string; slug?: string; content?: { wishes?: { enabled?: boolean } } }>();
}
