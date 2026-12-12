import type { LiveEvent } from "@/components/realtime/useLiveEvents";

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** The admin's toast for a new or corrected receipt, or null for other events. */
export function paymentAlert({ event, data }: LiveEvent) {
  if (event === "payment.submitted") return `New payment receipt received. ${text(data.couple)} selected “${text(data.template)}”.`;
  if (event === "payment.resubmitted") return `Corrected receipt received. ${text(data.couple)} sent a new receipt for “${text(data.template)}”.`;
  return null;
}

/** The couple's toast for an event, or null for events they do not need to see. */
export function coupleAlert({ event, data }: LiveEvent): { tone: "success" | "error" | "info"; text: string } | null {
  if (event === "payment.approved") return { tone: "success", text: `Your payment has been approved. Your “${text(data.template)}” wedding template is now unlocked.` };
  if (event === "payment.rejected") return { tone: "error", text: `Your receipt was not accepted${text(data.note) ? `: ${text(data.note)}` : "."} Please upload a corrected receipt.` };
  if (event === "rsvp.received") return { tone: "info", text: data.attending ? `${text(data.guest)} replied: coming (${Number(data.count) || 1}).` : `${text(data.guest)} replied: not coming.` };
  if (event === "wish.received") return { tone: "info", text: `${text(data.name)} left you a wish.` };
  return null;
}
