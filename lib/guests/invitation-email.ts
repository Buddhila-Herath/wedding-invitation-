import { invitePhrase, isWedding } from "../wedding/events.ts";
import { emailWords } from "../i18n/email.ts";
import { dateLocale, fill, messagesFor } from "../i18n/messages.ts";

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
  /** en (default), si or ta: the language the owner chose for the invitation. */
  language?: string;
  /** A "please reply" nudge to a guest who has not answered, instead of the first invitation. */
  reminder?: boolean;
};

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** The invitation (or reminder) email. Weddings keep their wording; other events say what they are invited to. */
export function invitationEmail({ guestName, date, venueName, link, accentColor, language, reminder = false, ...site }: Invitation) {
  const accent = /^#[0-9a-fA-F]{6}$/.test(accentColor ?? "") ? accentColor : "#a88739";
  const words = emailWords(language);
  const wedding = isWedding(site);
  const couple = `${site.groomName ?? ""} & ${site.brideName ?? ""}`;
  const phrase = invitePhrase(site);
  const day = date && !Number.isNaN(Date.parse(`${date}T00:00:00Z`))
    ? new Date(`${date}T00:00:00Z`).toLocaleDateString(dateLocale(language), { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    : "";
  const details = [day, venueName ?? ""].filter(Boolean);
  const subject = fill(reminder ? (wedding ? words.reminderSubjectWedding : words.reminderSubjectEvent) : (wedding ? words.subjectWedding : words.subjectEvent), { couple, phrase }).replace(/[\r\n]+/g, " ");
  const sentence = fill(wedding ? words.sentenceWedding : words.sentenceEvent, { couple, phrase });
  const kicker = wedding ? words.kickerWedding : words.kickerEvent;
  const heading = wedding ? couple : phrase;
  const dear = fill(messagesFor(language).dear, { name: guestName });
  const lead = reminder ? words.reminderIntro : sentence;
  const ask = fill(reminder ? words.reminderAsk : words.ask, { link });
  const button = reminder ? words.reminderButton : words.button;
  const text = [dear, ...(reminder ? [lead, sentence] : [lead]), ...details, ask].join("\n\n");
  const html = `<div style="background:#f7f4ee;padding:32px 12px;font-family:Georgia,serif;color:#29251f;text-align:center">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border-top:6px solid ${accent};border-radius:12px;padding:36px 24px">
<p style="margin:0 0 20px;font-size:15px">${escapeHtml(dear)}</p>
${reminder ? `<p style="margin:0 0 20px;font-size:15px">${escapeHtml(words.reminderIntro)}</p>\n` : ""}<p style="margin:0;font-size:13px;letter-spacing:3px;text-transform:uppercase;color:${accent}">${escapeHtml(kicker)}</p>
<h1 style="margin:16px 0;font-size:32px;font-weight:normal">${escapeHtml(heading)}</h1>
${details.map((line) => `<p style="margin:4px 0;font-size:15px">${escapeHtml(line)}</p>`).join("")}
<p style="margin:28px 0"><a href="${escapeHtml(link)}" style="display:inline-block;background:${accent};color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:999px;font-size:15px">${escapeHtml(button)}</a></p>
<p style="margin:0;font-size:12px;color:#6F675B">${escapeHtml(words.privateLink)}</p>
</div></div>`;
  return { subject, text, html };
}
