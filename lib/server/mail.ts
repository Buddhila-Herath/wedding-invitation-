import type { Mail } from "@/lib/mail-messages";
import { getConfiguredAppUrl } from "@/lib/server/app-url";
import { connectToDatabase } from "@/lib/server/mongodb";
import { emailEnabled } from "@/lib/server/email";
import Admin from "@/models/Admin";
import CoupleAccount from "@/models/CoupleAccount";

/** Sends one notice. Never throws: an email problem must not undo the action that caused it. */
export async function mailAddress(to: string | undefined, mail: Mail) {
  if (!to || !emailEnabled()) return false;
  try {
    // Only the configured address: a link built from the request could be forged.
    const base = getConfiguredAppUrl();
    const link = base ? `\n\nOpen: ${new URL(mail.path, base)}` : "";
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": process.env.BREVO_API_KEY!, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { email: process.env.EMAIL_FROM, name: process.env.EMAIL_FROM_NAME || "Invitation Sites" },
        to: [{ email: to }],
        subject: mail.subject,
        textContent: `${mail.text}${link}`,
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) console.error("Brevo refused a notification email:", response.status);
    return response.ok;
  } catch (error) {
    console.error("Sending a notification email failed:", error);
    return false;
  }
}

export async function mailAdmin(mail: Mail | null) {
  if (!mail || !emailEnabled()) return;
  try {
    await connectToDatabase();
    const to = process.env.ADMIN_NOTIFY_EMAIL?.trim() || (await Admin.findOne().select("email").lean<{ email: string }>())?.email;
    await mailAddress(to, mail);
  } catch (error) {
    console.error("Emailing the admin failed:", error);
  }
}

export async function mailCouple(coupleId: string, mail: Mail | null) {
  if (!mail || !emailEnabled()) return;
  try {
    await connectToDatabase();
    const account = await CoupleAccount.findById(coupleId).select("email").lean<{ email: string }>();
    await mailAddress(account?.email, mail);
  } catch (error) {
    console.error("Emailing an account failed:", error);
  }
}
