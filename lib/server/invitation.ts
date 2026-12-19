import { createGreeting, invitationGuestName } from "@/lib/guests/greetings";
import { hashInvitationToken } from "@/lib/guests/token";
import { viewUpdate } from "@/lib/guests/views";
import { normalizeLanguage } from "@/lib/i18n/messages";
import { safeWedding } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { PUBLIC_WEDDING } from "@/lib/server/home-wedding";
import type { PublicInvitation } from "@/lib/types";
import Guest from "@/models/Guest";
import Wedding from "@/models/Wedding";

/**
 * One guest's invitation by their private link, or null for a wrong, revoked or unpublished one.
 * `countView` records that the link was opened. Rendering the page on the server does not count it
 * (link-preview bots fetch pages too); the browser's own call does.
 */
export async function loadInvitation(token: string, { countView }: { countView: boolean }): Promise<PublicInvitation | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  await connectToDatabase();
  const guest = await Guest.findOne({ invitationTokenHash: hashInvitationToken(token), invitationStatus: "active" })
    .select("weddingId guestType primaryGuestName secondaryGuestName familyName rsvpStatus rsvpCount rsvpMessage")
    .lean();
  if (!guest) return null;
  const wedding = await Wedding.findOne({ _id: guest.weddingId ?? "primary", ...PUBLIC_WEDDING }).lean();
  if (!wedding) return null;

  if (countView) {
    // Never lets a counting problem break the invitation.
    try {
      await Guest.updateOne({ _id: guest._id }, viewUpdate(new Date()), { timestamps: false, updatePipeline: true });
    } catch (viewError) {
      console.error("Recording an invitation view failed:", viewError);
    }
  }
  const language = normalizeLanguage(wedding.language);
  return {
    guest: {
      guestType: guest.guestType,
      greeting: createGreeting(guest, language),
      guestName: invitationGuestName(guest, language),
      rsvpStatus: guest.rsvpStatus ?? "pending",
      rsvpCount: guest.rsvpCount ?? 0,
      rsvpMessage: guest.rsvpMessage ?? "",
    },
    wedding: safeWedding(wedding),
  } as PublicInvitation;
}
