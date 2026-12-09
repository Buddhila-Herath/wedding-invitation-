import { invitationEmail } from "@/lib/guests/invitation-email";
import { takeSendSlot } from "@/lib/server/rate-limit";
import Guest from "@/models/Guest";
import Wedding from "@/models/Wedding";

export function emailEnabled() {
  return Boolean(process.env.BREVO_API_KEY && process.env.EMAIL_FROM);
}

type Recipient = {
  _id: unknown;
  guestType: string;
  primaryGuestName: string;
  secondaryGuestName?: string | null;
  familyName?: string | null;
  email?: string | null;
};

/** Emails one invitation and records the result on the guest. Never throws. */
export async function emailInvitation(guest: Recipient, weddingId: string, link: string): Promise<"sent" | "failed" | undefined> {
  const to = guest.email;
  if (!to || !emailEnabled()) return undefined;
  let sent = false;
  try {
    // Protects the email quota: a wedding can only send so many a day.
    if (!await takeSendSlot(weddingId, "email")) throw new Error("Daily email limit reached for this wedding.");
    const wedding = await Wedding.findById(weddingId).select("groomName brideName weddingDate venueName content.design").lean<{
      groomName: string; brideName: string; weddingDate?: string; venueName?: string; content?: { design?: { style?: { accentColor?: string } } };
    }>();
    if (!wedding) return undefined;
    const name = guest.guestType === "couple"
      ? `${guest.primaryGuestName} & ${guest.secondaryGuestName}`
      : [guest.primaryGuestName, guest.familyName].filter(Boolean).join(" ");
    const message = invitationEmail({ ...wedding, guestName: name, link, accentColor: wedding.content?.design?.style?.accentColor });
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": process.env.BREVO_API_KEY!, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { email: process.env.EMAIL_FROM, name: process.env.EMAIL_FROM_NAME || `${wedding.groomName} & ${wedding.brideName}` },
        to: [{ email: to, name }],
        subject: message.subject,
        htmlContent: message.html,
        textContent: message.text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    sent = response.ok;
    if (!sent) console.error("Brevo refused an invitation email:", response.status, (await response.text()).slice(0, 300));
  } catch (error) {
    console.error("Sending an invitation email failed:", error);
  }
  await Guest.updateOne({ _id: guest._id }, sent ? { emailSentTo: to, $unset: { emailFailedTo: 1 } } : { emailFailedTo: to });
  return sent ? "sent" : "failed";
}

