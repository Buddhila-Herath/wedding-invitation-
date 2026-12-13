import { invitePhrase, isWedding } from "../wedding/events.ts";

type Invitation = {
  guestName: string;
  eventType?: string;
  groomName?: string;
  brideName?: string;
  eventTitle?: string;
  hostName?: string;
  eventLabel?: string;
  /** The day of the event (wedding date or event date). */
  date?: string;
  venueName?: string;
  link: string;
  accentColor?: string;
};

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** The invitation email. Weddings keep their wording; other events say what they are invited to. */
export function invitationEmail({ guestName, date, venueName, link, accentColor, ...site }: Invitation) {
  const accent = /^#[0-9a-fA-F]{6}$/.test(accentColor ?? "") ? accentColor : "#a88739";
  const wedding = isWedding(site);
  const couple = `${site.groomName ?? ""} & ${site.brideName ?? ""}`;
  const phrase = invitePhrase(site);
  const day = date && !Number.isNaN(Date.parse(`${date}T00:00:00Z`))
    ? new Date(`${date}T00:00:00Z`).toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    : "";
  const details = [day, venueName ?? ""].filter(Boolean);
  const subject = (wedding ? `You're invited: ${couple}'s wedding` : `You're invited: ${phrase}`).replace(/[\r\n]+/g, " ");
  const sentence = wedding ? `You are invited to the wedding of ${couple}.` : `You are invited to ${phrase}.`;
  const kicker = wedding ? "You are invited to the wedding of" : "You are invited to";
  const heading = wedding ? couple : phrase;
  const text = [`Dear ${guestName},`, sentence, ...details, `Open your invitation and let us know if you can come: ${link}`].join("\n\n");
  const html = `<div style="background:#f7f4ee;padding:32px 12px;font-family:Georgia,serif;color:#29251f;text-align:center">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border-top:6px solid ${accent};border-radius:12px;padding:36px 24px">
<p style="margin:0 0 20px;font-size:15px">Dear ${escapeHtml(guestName)},</p>
<p style="margin:0;font-size:13px;letter-spacing:3px;text-transform:uppercase;color:${accent}">${kicker}</p>
<h1 style="margin:16px 0;font-size:32px;font-weight:normal">${escapeHtml(heading)}</h1>
${details.map((line) => `<p style="margin:4px 0;font-size:15px">${escapeHtml(line)}</p>`).join("")}
<p style="margin:28px 0"><a href="${escapeHtml(link)}" style="display:inline-block;background:${accent};color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:999px;font-size:15px">Open your invitation</a></p>
<p style="margin:0;font-size:12px;color:#81796c">This link is just for you. Please do not forward it.</p>
</div></div>`;
  return { subject, text, html };
}
