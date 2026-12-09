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
};

export type SendOptions = { guests: SendRecipient[]; emailEnabled: boolean; whatsAppEnabled: boolean };
export type SendResult = { id: string; email?: Delivery; whatsapp?: Delivery; error?: string };

/** Guests per request, so one request finishes well before a timeout. */
export const SEND_BATCH = 10;
