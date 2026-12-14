import { coupleAlert, pushMessage, type LiveEvent } from "./realtime/messages.ts";

export type Mail = { subject: string; text: string; path: string };

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** The admin's email for an event, or null when it is not worth one. Security alerts are emailed by the audit log. */
export function adminMail(message: LiveEvent): Mail | null {
  if (!["payment.submitted", "payment.resubmitted", "request.submitted"].includes(message.event)) return null;
  const push = pushMessage(message);
  return push && { subject: push.title, text: push.body, path: push.url };
}

/**
 * The account owner's email. Replies and wishes are left to the dashboard: one event can have
 * hundreds, which would use up the daily email quota that invitations need.
 */
export function coupleMail(message: LiveEvent): Mail | null {
  if (!["payment.approved", "payment.rejected", "request.updated", "site.suspended", "site.reactivated"].includes(message.event)) return null;
  const alert = coupleAlert(message);
  const push = pushMessage(message);
  return alert && push && { subject: push.title, text: alert.text, path: push.url };
}

/** Confirmations of the owner's own actions. */
export const receiptReceivedMail = (template: unknown): Mail => ({
  subject: "We received your payment receipt",
  text: `We received your receipt for the “${text(template)}” template. We will check it and email you when it is approved or if something needs correcting.`,
  path: "/couple/dashboard",
});

export const requestReceivedMail = (title: unknown): Mail => ({
  subject: "We received your request",
  text: `We received your request “${text(title)}”. We will email you when there is an update.`,
  path: "/couple/dashboard",
});

export const passwordChangedMail: Mail = {
  subject: "Your password was changed",
  text: "Your password was just changed and other devices were signed out. If you did not do this, contact us straight away.",
  path: "/couple/login",
};

export const accountDeletedMail: Mail = {
  subject: "Your account was deleted",
  text: "Your account, invitation website and guest list have been deleted. If you did not do this, contact us straight away.",
  path: "/",
};

export const welcomeMail: Mail = {
  subject: "Your account is ready",
  text: "Your account has been created. Sign in any time to make your invitation website and invite your guests.",
  path: "/couple/dashboard",
};
