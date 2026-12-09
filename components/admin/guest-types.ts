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
  emailStatus?: "sent" | "failed";
  whatsAppStatus?: "sent" | "failed";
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

export function guestName(guest: Guest) {
  if (guest.guestType === "couple") {
    return `${guest.primaryGuestName} & ${guest.secondaryGuestName}`;
  }
  if (guest.guestType === "family" && guest.familyName) {
    return `${guest.primaryGuestName} ${guest.familyName}`;
  }
  return guest.primaryGuestName;
}

export function formatType(type: GuestType) {
  return type.charAt(0).toUpperCase() + type.slice(1);
}
