import { invitationGuestName } from "../guests/greetings.ts";
import { eventHeadline, invitePhrase, isWedding } from "../wedding/events.ts";
import { fill, LANGUAGES, normalizeLanguage, type Language } from "./messages.ts";

/**
 * The text of a WhatsApp message sent through the linked WhatsApp Web number.
 * No approved template is needed, so the admin (for everyone) and each couple (for their own guests)
 * can write the wording. Placeholders:
 *   {guest}  the guest's name, e.g. "Sandun & Samantha" or "Perera Family"
 *   {couple} the names for a wedding ("Kasun & Nadeesha"), or the event's title/host for other events
 *   {event}  a full phrase: "the wedding of Kasun & Nadeesha" / "Nadeesha's Birthday Celebration"
 *   {link}   the guest's private invitation link (required)
 */
export type WhatsAppKind = "invitation" | "reminder";
export const WHATSAPP_KINDS: readonly WhatsAppKind[] = ["invitation", "reminder"];
export const WHATSAPP_PLACEHOLDERS = ["guest", "couple", "event", "link"] as const;
export const WORDING_MIN = 10;
export const WORDING_MAX = 800;

/** What the admin saves: any language and kind may be missing, and then the built-in text is used. */
export type WhatsAppWording = Partial<Record<Language, Partial<Record<WhatsAppKind, string>>>>;

type Words = Record<`${WhatsAppKind}${"Wedding" | "Event"}`, string>;

const en: Words = {
  invitationWedding: "Hello {guest},\n\nYou are invited to the wedding of {couple}.\n\nOpen your personal invitation and let us know if you can come:\n{link}",
  invitationEvent: "Hello {guest},\n\nYou are invited to {event}.\n\nOpen your personal invitation and let us know if you can come:\n{link}",
  reminderWedding: "Hello {guest},\n\nA friendly reminder: we have not heard from you yet about the wedding of {couple}. Please let us know if you can come:\n{link}",
  reminderEvent: "Hello {guest},\n\nA friendly reminder: we have not heard from you yet about {event}. Please let us know if you can come:\n{link}",
};

const si: Words = {
  invitationWedding: "ආයුබෝවන් {guest},\n\n{couple} ගේ මංගල උත්සවයට ඔබට ආරාධනා කරමු.\n\nඔබේ ආරාධනා පත්‍රය විවෘත කර ඔබට පැමිණිය හැකිදැයි අපට දන්වන්න:\n{link}",
  invitationEvent: "ආයුබෝවන් {guest},\n\n{event} සඳහා ඔබට ආරාධනා කරමු.\n\nඔබේ ආරාධනා පත්‍රය විවෘත කර ඔබට පැමිණිය හැකිදැයි අපට දන්වන්න:\n{link}",
  reminderWedding: "ආයුබෝවන් {guest},\n\nසිහිකැඳවීමක්: {couple} ගේ මංගල ආරාධනාවට ඔබගේ පිළිතුර තවම අපට ලැබී නැත. පැමිණිය හැකිදැයි කරුණාකර දන්වන්න:\n{link}",
  reminderEvent: "ආයුබෝවන් {guest},\n\nසිහිකැඳවීමක්: {event} ආරාධනාවට ඔබගේ පිළිතුර තවම අපට ලැබී නැත. පැමිණිය හැකිදැයි කරුණාකර දන්වන්න:\n{link}",
};

const ta: Words = {
  invitationWedding: "வணக்கம் {guest},\n\n{couple} ஆகியோரின் திருமணத்திற்கு உங்களை அன்புடன் அழைக்கிறோம்.\n\nஉங்கள் அழைப்பிதழைத் திறந்து, வர முடியுமா என்பதை எங்களுக்குத் தெரிவியுங்கள்:\n{link}",
  invitationEvent: "வணக்கம் {guest},\n\n{event} நிகழ்வுக்கு உங்களை அன்புடன் அழைக்கிறோம்.\n\nஉங்கள் அழைப்பிதழைத் திறந்து, வர முடியுமா என்பதை எங்களுக்குத் தெரிவியுங்கள்:\n{link}",
  reminderWedding: "வணக்கம் {guest},\n\nநினைவூட்டல்: {couple} திருமண அழைப்புக்கு உங்கள் பதில் இன்னும் கிடைக்கவில்லை. வர முடியுமா என்பதைத் தயவுசெய்து தெரிவியுங்கள்:\n{link}",
  reminderEvent: "வணக்கம் {guest},\n\nநினைவூட்டல்: {event} அழைப்புக்கு உங்கள் பதில் இன்னும் கிடைக்கவில்லை. வர முடியுமா என்பதைத் தயவுசெய்து தெரிவியுங்கள்:\n{link}",
};

const WORDS: Record<Language, Words> = { en, si, ta };

/** The wording used when neither the couple nor the admin has written their own. */
export function builtInWording(language: unknown, kind: WhatsAppKind, wedding: boolean) {
  return WORDS[normalizeLanguage(language)][`${kind}${wedding ? "Wedding" : "Event"}` as keyof Words];
}

/** A reason the wording cannot be used, or null when it is fine. */
export function wordingProblem(value: unknown): string | null {
  if (typeof value !== "string") return "Write the message text.";
  const text = value.trim();
  if (text.length < WORDING_MIN) return `Write at least ${WORDING_MIN} characters.`;
  if (text.length > WORDING_MAX) return `Keep it under ${WORDING_MAX} characters.`;
  const used = [...text.matchAll(/\{(\w*)\}/g)].map((match) => match[1]);
  const unknown = used.find((name) => !(WHATSAPP_PLACEHOLDERS as readonly string[]).includes(name));
  if (unknown !== undefined) return `{${unknown}} is not a known placeholder. Use ${WHATSAPP_PLACEHOLDERS.map((name) => `{${name}}`).join(", ")}.`;
  if (!used.includes("link")) return "The message must include {link}, or guests cannot open their invitation.";
  return null;
}

/** Tidies line endings and stray spaces, so what is saved is what is sent. */
export function cleanWording(value: string) {
  return value.replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

type Site = Parameters<typeof eventHeadline>[0];
type Guest = Parameters<typeof invitationGuestName>[0];

/** A value from a name field cannot carry a second placeholder or WhatsApp control characters into the text. */
const plain = (value: string) => value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").replace(/[{}]/g, "").replace(/\s+/g, " ").trim();

/**
 * Wedding's own wording, else the admin's for the site's language, else the built-in text.
 * Anything stored that no longer passes the checks is skipped, so a bad record can never stop a send.
 */
export function chooseWording(options: { kind: WhatsAppKind; language?: unknown; wedding: boolean; couple?: string | null; admin?: WhatsAppWording | null }) {
  const language = normalizeLanguage(options.language);
  const own = options.couple?.trim();
  if (own && !wordingProblem(own)) return cleanWording(own);
  const shared = options.admin?.[language]?.[options.kind]?.trim();
  if (shared && !wordingProblem(shared)) return cleanWording(shared);
  return builtInWording(language, options.kind, options.wedding);
}

/** The finished message for one guest. */
export function renderWhatsAppMessage(options: {
  kind: WhatsAppKind;
  site: Site & { language?: unknown };
  guest: Guest;
  link: string;
  couple?: string | null;
  admin?: WhatsAppWording | null;
}) {
  const language = normalizeLanguage(options.site?.language);
  const text = chooseWording({ kind: options.kind, language, wedding: isWedding(options.site), couple: options.couple, admin: options.admin });
  return fill(text, {
    guest: plain(invitationGuestName(options.guest, language)),
    couple: plain(eventHeadline(options.site)),
    event: plain(invitePhrase(options.site)),
    link: options.link,
  });
}

/** Only the languages and kinds that are valid and written correctly, ready to store. */
export function cleanAdminWording(value: unknown): { wording: WhatsAppWording; error?: string } {
  const wording: WhatsAppWording = {};
  if (typeof value !== "object" || value === null || Array.isArray(value)) return { wording, error: "Send the wording as an object." };
  for (const [language, kinds] of Object.entries(value)) {
    if (!(LANGUAGES as readonly string[]).includes(language)) return { wording, error: `Unknown language "${language.slice(0, 10)}".` };
    if (typeof kinds !== "object" || kinds === null || Array.isArray(kinds)) return { wording, error: "Each language needs its messages." };
    for (const [kind, text] of Object.entries(kinds)) {
      if (!(WHATSAPP_KINDS as readonly string[]).includes(kind)) return { wording, error: `Unknown message "${kind.slice(0, 20)}".` };
      // An empty box means "use the built-in text".
      if (typeof text === "string" && !text.trim()) continue;
      const problem = wordingProblem(text);
      if (problem) return { wording, error: `${language.toUpperCase()} ${kind}: ${problem}` };
      const target = (wording[language as Language] ??= {});
      target[kind as WhatsAppKind] = cleanWording(text as string);
    }
  }
  return { wording };
}
