import type { GuestType } from "@/models/Guest";
import { fill, messagesFor } from "../i18n/messages.ts";

export function createGreeting(guest: {
  guestType: GuestType;
  primaryGuestName: string;
  secondaryGuestName?: string;
  familyName?: string;
}, language?: string) {
  const words = messagesFor(language);
  if (guest.guestType === "couple" && guest.secondaryGuestName) {
    return fill(words.dear, { name: `${guest.primaryGuestName} & ${guest.secondaryGuestName}` });
  }

  if (guest.guestType === "family") {
    // A named family reads the same here as in lists, alerts and messages: "Dear Silva Family,".
    return guest.familyName?.trim()
      ? fill(words.dear, { name: invitationGuestName(guest, language) })
      : fill(words.dear, { name: fill(words.andFamily, { name: guest.primaryGuestName }) });
  }

  return fill(words.dear, { name: guest.primaryGuestName });
}

/**
 * Only the guest's name, for {guestName} in invitation wording: "Sandun", "Sandun & Samantha",
 * "Perera Family". Never "Dear …" or punctuation; that belongs to the wording itself.
 */
export function invitationGuestName(guest: {
  guestType: GuestType;
  primaryGuestName: string;
  secondaryGuestName?: string;
  familyName?: string;
}, language?: string) {
  const primary = guest.primaryGuestName.trim();
  if (guest.guestType === "couple") {
    const secondary = guest.secondaryGuestName?.trim();
    return secondary ? `${primary} & ${secondary}` : primary;
  }
  if (guest.guestType === "family") {
    const family = guest.familyName?.trim();
    if (!family) return primary;
    // Already says "family" (in any of the three languages): leave it alone.
    return /(\bfamily|පවුල|குடும்பம்)$/i.test(family) ? family : fill(messagesFor(language).familyOf, { name: family });
  }
  return primary;
}

/**
 * The one name shown for a guest everywhere outside the classic wedding cover greeting: dashboard and
 * admin rows, live notifications, the sending list, emails, wishes and the import preview.
 * The same as {guestName} in invitation wording, so a family reads "Silva Family" in every place.
 */
export function guestDisplayName(guest: {
  guestType?: string | null;
  primaryGuestName?: string | null;
  secondaryGuestName?: string | null;
  familyName?: string | null;
}, language?: string) {
  const type = guest.guestType === "couple" || guest.guestType === "family" ? guest.guestType : "individual";
  return invitationGuestName({
    guestType: type,
    primaryGuestName: guest.primaryGuestName ?? "",
    secondaryGuestName: guest.secondaryGuestName ?? undefined,
    familyName: guest.familyName ?? undefined,
  }, language) || "A guest";
}
