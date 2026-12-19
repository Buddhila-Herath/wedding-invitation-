import { createHash } from "node:crypto";
import { allowFor, clientAddress } from "@/lib/server/rate-limit";
import { connectToDatabase } from "@/lib/server/mongodb";
import Admin from "@/models/Admin";
import AuditEvent from "@/models/AuditEvent";
import { notifyAdmin } from "@/lib/server/notify";

export type AuditAction =
  | "login" | "login_code" | "login_locked" | "logout" | "session_reuse" | "password_change"
  | "2fa_enable" | "2fa_disable" | "sessions_revoke" | "guests_export" | "guests_import"
  | "couple_link_create" | "couple_link_revoke" | "wedding_delete" | "invitations_send" | "reminders_send"
  | "couple_register" | "couple_login" | "couple_logout" | "couple_block" | "couple_unblock" | "wedding_start"
  | "payment_submit" | "payment_approve" | "payment_reject" | "payment_settings"
  | "guest_revoke" | "guest_reactivate" | "wedding_suspend" | "wedding_reactivate" | "account_profile"
  | "account_delete" | "password_reset" | "custom_request" | "custom_request_update" | "custom_request_assign"
  | "whatsapp_command" | "whatsapp_wording";

type AuditInput = { action: AuditAction; outcome: "success" | "failure" | "blocked"; actor: string; weddingId?: string; detail?: string };

/** Events worth an email to the admin straight away. */
const ALERTS: Partial<Record<AuditAction, { when: AuditInput["outcome"][]; text: string }>> = {
  login_locked: { when: ["blocked"], text: "Too many failed sign-in attempts. Sign-in is locked for 15 minutes." },
  session_reuse: { when: ["blocked"], text: "An old sign-in token was used a second time. That usually means it was copied, so that session was ended." },
  password_change: { when: ["success"], text: "The admin password was changed and every other browser was signed out." },
  "2fa_enable": { when: ["success"], text: "Two-step sign-in was turned on." },
  "2fa_disable": { when: ["success"], text: "Two-step sign-in was turned OFF." },
};

/** Who is acting before they are signed in: a short hash, never the email itself. */
export const emailActor = (email: string) => `email:${createHash("sha256").update(email.toLowerCase()).digest("hex").slice(0, 12)}`;

async function alertAdmin(action: AuditAction, text: string, ip: string) {
  // At most one alert per kind of event per hour, so an attack cannot flood the inbox or the phone.
  if (!await allowFor("alert", action, 1, 60 * 60_000)) return;
  // Phone / desktop notification and the open admin dashboard (when set up).
  await notifyAdmin("security.alert", { action, text });
  if (!process.env.BREVO_API_KEY || !process.env.EMAIL_FROM) return;
  const admin = await Admin.findOne().select("email").lean<{ email: string }>();
  const to = process.env.SECURITY_ALERT_EMAIL?.trim() || admin?.email;
  if (!to) return;
  await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { email: process.env.EMAIL_FROM, name: "Wedding admin security" },
      to: [{ email: to }],
      subject: "Security alert for your wedding admin",
      textContent: `${text}\n\nWhen: ${new Date().toISOString()}\nFrom address: ${ip}\n\nIf this was not you, sign in, open Security, choose "Sign out all other browsers" and change your password.`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
}

/** Records an event and, for the serious ones, emails the admin. Never throws, so it can never break the request. */
export async function audit(event: AuditInput) {
  try {
    const ip = await clientAddress();
    const entry = { ...event, ip, detail: event.detail?.slice(0, 200) };
    // One structured line per event, for whatever collects this host's logs.
    console.info(JSON.stringify({ audit: true, at: new Date().toISOString(), ...entry }));
    await connectToDatabase();
    await AuditEvent.create(entry);
    const alert = ALERTS[event.action];
    if (alert?.when.includes(event.outcome)) await alertAdmin(event.action, alert.text, ip);
  } catch (error) {
    console.error("Writing the audit log failed:", error);
  }
}
