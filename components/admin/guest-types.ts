import { guestDisplayName } from "@/lib/guests/greetings";

export type GuestType = "individual" | "couple" | "family";
export type InvitationStatus = "active" | "revoked";

export type Guest = {
  id: string;
  guestType: GuestType;
  primaryGuestName: string;
  secondaryGuestName?: string;
  familyName?: string;
  email?: string;
  phone?: string;
  invitationStatus: InvitationStatus;
  rsvpStatus?: "pending" | "accepted" | "declined";
  rsvpCount?: number;
  rsvpMessage?: string;
  rsvpAt?: string;
  /** Opens of the personal link (a refresh within half an hour counts once). */
  viewCount?: number;
  firstViewedAt?: string;
  lastViewedAt?: string;
  reminderSentAt?: string;
  reminderCount?: number;
  emailStatus?: "sent" | "failed";
  whatsAppStatus?: "queued" | "sent" | "failed";
};

export type GuestStats = { invited: number; attending: number; declined: number; pending: number };

export type GuestFormValues = {
  guestType: GuestType;
  primaryGuestName: string;
  secondaryGuestName: string;
  familyName: string;
  email: string;
  phone: string;
};

/** The guest's name in lists and messages: the same helper as invitations and notifications use. */
export function guestName(guest: Guest) {
  return guestDisplayName(guest);
}

export function formatType(type: GuestType) {
  return type.charAt(0).toUpperCase() + type.slice(1);
}
