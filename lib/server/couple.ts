import { hashInvitationToken } from "@/lib/guests/token";
import { findOwnedWedding, getAuthenticatedCouple } from "@/lib/server/couple-auth";
import { connectToDatabase } from "@/lib/server/mongodb";
import { allowRequest } from "@/lib/server/rate-limit";
import Wedding from "@/models/Wedding";

export type CoupleWedding = { _id: string; groomName?: string; brideName?: string; eventType?: string; eventTitle?: string; hostName?: string; templateId?: string; slug?: string; content?: { wishes?: { enabled?: boolean } }; viaAccount: boolean };

/** "me" = the signed-in couple's own wedding. Never a valid private link (those are 43 characters). */
import { ACCOUNT_TOKEN } from "@/lib/couple-token";
export { ACCOUNT_TOKEN } from "@/lib/couple-token";

/**
 * The wedding a couple may manage: either from their private link, or (token "me") the unlocked
 * wedding of the signed-in couple account. Never taken from the request body. Null when neither applies.
 */
export async function findCoupleWedding(token: string): Promise<CoupleWedding | null> {
  const fields = "groomName brideName eventType eventTitle hostName templateId slug content.wishes.enabled";
  if (token === ACCOUNT_TOKEN) {
    const couple = await getAuthenticatedCouple();
    if (!couple) return null;
    if (!await allowRequest("couple", 300, 60_000, couple._id)) return null;
    // The account's own site, found through the site's coupleId (see findOwnedWedding).
    const owned = await findOwnedWedding(couple);
    if (!owned) return null;
    // Only an approved (active) wedding can be managed; missing status never applies to account weddings.
    const wedding = await Wedding.findOne({ _id: owned._id, coupleId: couple._id, accessStatus: "active" }).select(fields).lean<Omit<CoupleWedding, "viaAccount">>();
    return wedding ? { ...wedding, viaAccount: true } : null;
  }
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  // Per address; a couple's own use stays far below this.
  if (!await allowRequest("couple", 300, 60_000)) return null;
  await connectToDatabase();
  // A suspended site cannot be managed through its private link either.
  const wedding = await Wedding.findOne({ coupleAccessHash: hashInvitationToken(token), accessStatus: { $ne: "suspended" } }).select(fields).lean<Omit<CoupleWedding, "viaAccount">>();
  return wedding ? { ...wedding, viaAccount: false } : null;
}
