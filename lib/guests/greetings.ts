import type { GuestType } from "@/models/Guest";

export function createGreeting(guest: {
  guestType: GuestType;
  primaryGuestName: string;
  secondaryGuestName?: string;
  familyName?: string;
}) {
  if (guest.guestType === "couple" && guest.secondaryGuestName) {
    return `Dear ${guest.primaryGuestName} & ${guest.secondaryGuestName},`;
  }

  if (guest.guestType === "family") {
    // A named family reads the same here as in lists, alerts and messages: "Dear Silva Family,".
    return guest.familyName?.trim() ? `Dear ${invitationGuestName(guest)},` : `Dear ${guest.primaryGuestName} and Family,`;
  }

  return `Dear ${guest.primaryGuestName},`;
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
}) {
  const primary = guest.primaryGuestName.trim();
  if (guest.guestType === "couple") {
    const secondary = guest.secondaryGuestName?.trim();
    return secondary ? `${primary} & ${secondary}` : primary;
  }
  if (guest.guestType === "family") {
    const family = guest.familyName?.trim();
    if (!family) return primary;
    return /\bfamily$/i.test(family) ? family : `${family} Family`;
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
}) {
  const type = guest.guestType === "couple" || guest.guestType === "family" ? guest.guestType : "individual";
  return invitationGuestName({
    guestType: type,
    primaryGuestName: guest.primaryGuestName ?? "",
    secondaryGuestName: guest.secondaryGuestName ?? undefined,
    familyName: guest.familyName ?? undefined,
  }) || "A guest";
}
