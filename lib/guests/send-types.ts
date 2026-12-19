export type Channel = "email" | "whatsapp";
export type Delivery = "sent" | "failed";
/** WhatsApp through the linked number goes into a queue first, so it can also be "queued". */
export type WhatsAppDelivery = Delivery | "queued";

export type SendRecipient = {
  id: string;
  name: string;
  email: string;
  /** Empty unless the number can be messaged. */
  phone: string;
  emailStatus?: Delivery;
  whatsAppStatus?: WhatsAppDelivery;
  rsvpStatus: string;
  /** Opened their link at least once. */
  opened?: boolean;
  /** When the last reminder went out (ISO), if any. */
  remindedAt?: string;
};

export type QueueInfo = {
  connected: boolean; state: string; paused: boolean; pausedReason?: string;
  /** This site's messages still waiting. */
  queued: number;
  etaSeconds: number; dailyCap: number; sendFrom: number; sendUntil: number; timeZone: string;
  /** Admin only. */
  sentToday?: number; queuedAll?: number; number?: string;
};

export type SendOptions = {
  guests: SendRecipient[]; emailEnabled: boolean; whatsAppEnabled: boolean;
  /** WhatsApp reminders need their own approved message template (Cloud API only). */
  whatsAppReminderEnabled?: boolean;
  /** WhatsApp goes out through the linked number: queued, one message at a time. */
  whatsAppQueued?: boolean;
  /** Why WhatsApp cannot be used right now. */
  whatsAppNote?: string;
  queue?: QueueInfo | null;
};
export type SendResult = { id: string; email?: Delivery; whatsapp?: WhatsAppDelivery; error?: string; /** Not sent on purpose (for example reminded a few hours ago). */ skipped?: string };

/** One guest is reminded at most this often. */
export const REMINDER_COOLDOWN_MS = 24 * 60 * 60_000;

/** Guests per request, so one request finishes well before a timeout. */
export const SEND_BATCH = 10;

/** "about 12 minutes": how long until the queued WhatsApp messages are out. */
export function waitText(seconds: number) {
  if (seconds < 90) return "about a minute";
  const minutes = Math.round(seconds / 60);
  if (minutes < 90) return `about ${minutes} minutes`;
  return `about ${Math.round(minutes / 6) / 10} hours`;
}
