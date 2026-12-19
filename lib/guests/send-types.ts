export type Channel = "email" | "whatsapp";
export type Delivery = "sent" | "failed";

export type SendRecipient = {
  id: string;
  name: string;
  email: string;
  /** Empty unless the number can be messaged. */
  phone: string;
  emailStatus?: Delivery;
  whatsAppStatus?: Delivery;
  rsvpStatus: string;
  /** Opened their link at least once. */
  opened?: boolean;
  /** When the last reminder went out (ISO), if any. */
  remindedAt?: string;
};

export type SendOptions = { guests: SendRecipient[]; emailEnabled: boolean; whatsAppEnabled: boolean; /** WhatsApp reminders need their own approved message template. */ whatsAppReminderEnabled?: boolean };
export type SendResult = { id: string; email?: Delivery; whatsapp?: Delivery; error?: string; /** Not sent on purpose (for example reminded a few hours ago). */ skipped?: string };

/** One guest is reminded at most this often. */
export const REMINDER_COOLDOWN_MS = 24 * 60 * 60_000;

/** Guests per request, so one request finishes well before a timeout. */
export const SEND_BATCH = 10;
