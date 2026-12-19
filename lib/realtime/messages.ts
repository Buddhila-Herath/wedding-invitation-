/** A live event as the dashboards and push notifications receive it. */
export type LiveEvent = { event: string; data: Record<string, unknown> };

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** "Royal Maroon Wedding Template", "Golden Birthday Template" (no doubled "Birthday"), "Sage Leaf Template". */
function templatePhrase(template: string, eventType: string) {
  const name = template.replace(/\s+template$/i, "").trim();
  const kind = eventType && !name.toLowerCase().includes(eventType.toLowerCase()) ? ` ${eventType}` : "";
  return name ? `${name}${kind} Template` : `a${kind ? kind : ""} template`.replace(/^a ([AEIOU])/, "an $1");
}

/** The admin's text for a new payment: "Kasun & Nadeesha selected Royal Maroon Wedding Template." */
function paymentLine(data: Record<string, unknown>) {
  return `${text(data.couple)} selected ${templatePhrase(text(data.template), text(data.eventType))}.`;
}

/** The admin's toast for a new or corrected receipt, or null for other events. */
export function paymentAlert({ event, data }: LiveEvent) {
  if (event === "payment.submitted") return `New Payment Received. ${paymentLine(data)}`;
  if (event === "payment.resubmitted") return `Corrected receipt received. ${text(data.couple)} sent a new receipt for ${templatePhrase(text(data.template), text(data.eventType))}.`;
  return null;
}

/** The admin's toast for a new custom request or a reply on one, or null. */
export function requestAlert({ event, data }: LiveEvent) {
  if (event !== "request.submitted") return null;
  return data.reply ? `${text(data.name)} replied about “${text(data.title)}”.` : `New custom request: ${text(data.name)} asked about “${text(data.title)}”.`;
}

/** The admin's toast for a security alert, or null. */
export function securityAlert({ event, data }: LiveEvent) {
  return event === "security.alert" ? `Security alert: ${text(data.text)}` : null;
}

/** The organizer's toast for an event, or null for events they do not need to see. */
export function coupleAlert({ event, data }: LiveEvent): { tone: "success" | "error" | "info"; text: string } | null {
  if (event === "payment.approved") {
    // Older events carry no type: they were weddings.
    const kind = !text(data.eventType) || text(data.eventType) === "wedding" ? "wedding" : text(data.eventTypeName) || "event";
    return { tone: "success", text: `Your payment has been approved. Your “${text(data.template)}” ${kind} template is now unlocked.` };
  }
  if (event === "payment.rejected") return { tone: "error", text: `Your receipt was not accepted${text(data.note) ? `: ${text(data.note)}` : "."} Please upload a corrected receipt.` };
  if (event === "request.updated") return { tone: "info", text: `Your request “${text(data.title)}” was updated: ${text(data.status)}.` };
  if (event === "rsvp.received") return { tone: "info", text: data.attending ? `${text(data.guest)} replied: coming (${Number(data.count) || 1}).` : `${text(data.guest)} replied: not coming.` };
  if (event === "wish.received") return { tone: "info", text: `${text(data.name)} left you a wish.` };
  if (event === "site.suspended") return { tone: "error", text: "Your invitation site has been suspended by the platform. Please contact us." };
  if (event === "site.reactivated") return { tone: "success", text: "Your invitation site is live again." };
  if (event === "send.completed") return { tone: "success", text: Number(data.queued) > 0 ? `Invitations: ${Number(data.queued)} are queued on WhatsApp and go out one at a time. The rest went out.` : `Invitations sent: all ${Number(data.sent) || 0} went out.` };
  if (event === "send.failed") return { tone: "error", text: `Invitations: ${Number(data.sent) || 0} sent, ${Number(data.failed) || 0} could not be sent. Open your guest list to see which and try again.` };
  return null;
}

/** The phone/desktop notification for an event when the dashboard is closed, or null when none is needed. */
export function pushMessage(message: LiveEvent): { title: string; body: string; url: string; tag: string } | null {
  if (message.event === "security.alert") {
    return { title: "Security alert", body: text(message.data.text), url: "/admin/security", tag: `security-${text(message.data.action)}` };
  }
  if (message.event === "payment.submitted" || message.event === "payment.resubmitted") {
    return { title: message.event === "payment.submitted" ? "New Payment Received" : "Corrected payment receipt", body: paymentLine(message.data), url: "/admin/payments", tag: `payment-${text(message.data.paymentId)}` };
  }
  const request = requestAlert(message);
  if (request) return { title: "Custom request", body: request, url: "/admin/requests", tag: `request-${text(message.data.requestId)}` };
  const alert = coupleAlert(message);
  if (!alert) return null;
  const title = { "request.updated": "Your request", "payment.approved": "Payment approved", "payment.rejected": "Receipt needs attention", "rsvp.received": "New RSVP", "wish.received": "New wish", "send.completed": "Invitations sent", "send.failed": "Some invitations failed", "site.suspended": "Site suspended", "site.reactivated": "Site live again" }[message.event] ?? "Your invitation site";
  return { title, body: alert.text, url: "/couple/dashboard", tag: message.event.startsWith("payment.") ? "payment" : `${message.event}-${Date.now()}` };
}
