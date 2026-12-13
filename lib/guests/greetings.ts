import type { GuestType } from "@/models/Guest";

export function createGreeting(guest: {
  guestType: GuestType;
  primaryGuestName: string;
  secondaryGuestName?: string;
}) {
  if (guest.guestType === "couple" && guest.secondaryGuestName) {
    return `Dear ${guest.primaryGuestName} & ${guest.secondaryGuestName},`;
  }

  if (guest.guestType === "family") {
    return `Dear ${guest.primaryGuestName} and Family,`;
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
