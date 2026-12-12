/** A live event as the dashboards and push notifications receive it. */
export type LiveEvent = { event: string; data: Record<string, unknown> };

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** The admin's toast for a new or corrected receipt, or null for other events. */
export function paymentAlert({ event, data }: LiveEvent) {
  if (event === "payment.submitted") return `New payment receipt received. ${text(data.couple)} selected “${text(data.template)}”.`;
  if (event === "payment.resubmitted") return `Corrected receipt received. ${text(data.couple)} sent a new receipt for “${text(data.template)}”.`;
  return null;
}

/** The admin's toast for a security alert, or null. */
export function securityAlert({ event, data }: LiveEvent) {
  return event === "security.alert" ? `Security alert: ${text(data.text)}` : null;
}

/** The couple's toast for an event, or null for events they do not need to see. */
export function coupleAlert({ event, data }: LiveEvent): { tone: "success" | "error" | "info"; text: string } | null {
  if (event === "payment.approved") return { tone: "success", text: `Your payment has been approved. Your “${text(data.template)}” wedding template is now unlocked.` };
  if (event === "payment.rejected") return { tone: "error", text: `Your receipt was not accepted${text(data.note) ? `: ${text(data.note)}` : "."} Please upload a corrected receipt.` };
  if (event === "rsvp.received") return { tone: "info", text: data.attending ? `${text(data.guest)} replied: coming (${Number(data.count) || 1}).` : `${text(data.guest)} replied: not coming.` };
  if (event === "wish.received") return { tone: "info", text: `${text(data.name)} left you a wish.` };
  if (event === "site.suspended") return { tone: "error", text: "Your wedding site has been suspended by the platform. Please contact us." };
  if (event === "site.reactivated") return { tone: "success", text: "Your wedding site is live again." };
  if (event === "send.completed") return { tone: "success", text: `Invitations sent: all ${Number(data.sent) || 0} went out.` };
  if (event === "send.failed") return { tone: "error", text: `Invitations: ${Number(data.sent) || 0} sent, ${Number(data.failed) || 0} could not be sent. Open your guest list to see which and try again.` };
  return null;
}

/** The phone/desktop notification for an event when the dashboard is closed, or null when none is needed. */
export function pushMessage(message: LiveEvent): { title: string; body: string; url: string; tag: string } | null {
  if (message.event === "security.alert") {
    return { title: "Security alert", body: text(message.data.text), url: "/admin/security", tag: `security-${text(message.data.action)}` };
  }
  if (message.event === "payment.submitted" || message.event === "payment.resubmitted") {
    return { title: message.event === "payment.submitted" ? "New Wedding Payment" : "Corrected payment receipt", body: `${text(message.data.couple)} uploaded a payment receipt.`, url: "/admin/payments", tag: `payment-${text(message.data.paymentId)}` };
  }
  const alert = coupleAlert(message);
  if (!alert) return null;
  const title = { "payment.approved": "Payment approved", "payment.rejected": "Receipt needs attention", "rsvp.received": "New RSVP", "wish.received": "New wish", "send.completed": "Invitations sent", "send.failed": "Some invitations failed", "site.suspended": "Site suspended", "site.reactivated": "Site live again" }[message.event] ?? "Your wedding";
  return { title, body: alert.text, url: "/couple/dashboard", tag: message.event.startsWith("payment.") ? "payment" : `${message.event}-${Date.now()}` };
}
