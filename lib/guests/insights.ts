/** The owner's invitation numbers, worked out from the guest list. Plain data in, plain numbers out, so it is easy to test. */

export type InsightGuest = {
  invitationStatus?: string;
  rsvpStatus?: string;
  rsvpCount?: number;
  viewCount?: number;
  emailStatus?: string;
  whatsAppStatus?: string;
};

export type Engagement = {
  /** Active invitations (cancelled links are not counted). */
  invited: number;
  /** Opened their link, or replied (a reply proves it was opened, even from before opens were counted). */
  opened: number;
  replied: number;
  accepted: number;
  declined: number;
  waiting: number;
  /** Opened but have not replied yet: the ones most worth a reminder. */
  openedNoReply: number;
  /** Never opened and never replied. */
  neverOpened: number;
  people: number;
  /** Percentages, 0-100, whole numbers. */
  openRate: number;
  replyRate: number;
  /** Of those who opened, how many replied. */
  replyRateAmongOpened: number;
};

const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

export function engagement(all: InsightGuest[]): Engagement {
  const guests = all.filter((guest) => (guest.invitationStatus ?? "active") === "active");
  const status = (guest: InsightGuest) => guest.rsvpStatus ?? "pending";
  const accepted = guests.filter((guest) => status(guest) === "accepted");
  const declined = guests.filter((guest) => status(guest) === "declined");
  const replied = accepted.length + declined.length;
  const opened = guests.filter((guest) => (guest.viewCount ?? 0) > 0 || status(guest) !== "pending");
  const openedNoReply = opened.filter((guest) => status(guest) === "pending").length;
  return {
    invited: guests.length,
    opened: opened.length,
    replied,
    accepted: accepted.length,
    declined: declined.length,
    waiting: guests.length - replied,
    openedNoReply,
    neverOpened: guests.length - opened.length,
    people: accepted.reduce((sum, guest) => sum + (guest.rsvpCount ?? 0), 0),
    openRate: percent(opened.length, guests.length),
    replyRate: percent(replied, guests.length),
    replyRateAmongOpened: percent(replied, opened.length),
  };
}
