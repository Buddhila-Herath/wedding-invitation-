/**
 * The language of one invitation. The platform itself (admin, dashboards, sign-in) stays in English;
 * only what a guest sees on their invitation and in the messages sent to them follows this choice.
 * The owner picks it in their dashboard after purchase; English is the default.
 * No imports on purpose, so tests and server code can load this file directly.
 */
export const LANGUAGES = ["en", "si", "ta"] as const;
export type Language = (typeof LANGUAGES)[number];

/** Each name is written in its own language, so a person can find theirs. */
export const LANGUAGE_NAMES: Record<Language, string> = { en: "English", si: "සිංහල (Sinhala)", ta: "தமிழ் (Tamil)" };

/** Anything unknown or missing is English: every site made before languages existed. */
export function normalizeLanguage(value: unknown): Language {
  return typeof value === "string" && (LANGUAGES as readonly string[]).includes(value) ? (value as Language) : "en";
}

/** True for Sinhala and Tamil: the languages that need their own wording and fonts. */
export const isTranslated = (language: unknown) => normalizeLanguage(language) !== "en";

/** For Intl date formatting. */
export const dateLocale = (language: unknown) => ({ en: "en", si: "si-LK", ta: "ta-LK" })[normalizeLanguage(language)];

export type Messages = {
  rsvpTitle: string;
  thanksExpecting: string; // {count}
  thanksDeclined: string;
  changeReply: string;
  accept: string;
  decline: string;
  howMany: string;
  messageCouple: string;
  messageHost: string;
  optional: string;
  sendReply: string;
  sending: string;
  savedAccept: string;
  savedDecline: string;
  saveFailed: string;
  directions: string;
  saveTheDate: string;
  addToCalendar: string;
  otherCalendar: string;
  openGift: string;
  closeGift: string;
  giftQr: string;
  yourWish: string;
  sendWish: string;
  wishSent: string;
  wishFailed: string;
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  tapToOpen: string;
  playMusic: string;
  pauseMusic: string;
  cover: string;
  downloadPdf: string;
  preparing: string;
  tryAgain: string;
  /** "Dear {name}," */
  dear: string;
  /** "{name} and Family" for a family with no family name */
  andFamily: string;
  /** "{name} Family" */
  familyOf: string;
  schedule: string;
  photo: string;
  closePhoto: string;
  openInvitation: string;
};

const en: Messages = {
  rsvpTitle: "Will you join us?",
  thanksExpecting: "Thank you! We are expecting {count}.",
  thanksDeclined: "Thank you for letting us know.",
  changeReply: "Change my reply",
  accept: "Joyfully accept",
  decline: "Sadly decline",
  howMany: "How many people are coming?",
  messageCouple: "Message for the couple",
  messageHost: "Message for the host",
  optional: "(optional)",
  sendReply: "Send reply",
  sending: "Sending...",
  savedAccept: "Your reply is saved. We cannot wait to see you!",
  savedDecline: "Your reply is saved. Thank you for letting us know.",
  saveFailed: "Unable to save your reply.",
  directions: "Directions",
  saveTheDate: "Save the Date",
  addToCalendar: "Add to Calendar",
  otherCalendar: "Apple / Outlook calendar",
  openGift: "Open gift box",
  closeGift: "Close",
  giftQr: "Gift QR code",
  yourWish: "Your wish",
  sendWish: "Send wish",
  wishSent: "Thank you, your wish is on the page.",
  wishFailed: "Unable to send your wish.",
  days: "Days",
  hours: "Hours",
  minutes: "Minutes",
  seconds: "Seconds",
  tapToOpen: "Tap anywhere or press Enter",
  playMusic: "Play music",
  pauseMusic: "Pause music",
  cover: "Invitation cover",
  downloadPdf: "Download invitation as PDF",
  preparing: "Preparing...",
  tryAgain: "Try again",
  dear: "Dear {name},",
  andFamily: "{name} and Family",
  familyOf: "{name} Family",
  schedule: "Schedule",
  photo: "Photo",
  closePhoto: "Close photo",
  openInvitation: "Open invitation",
};

const si: Messages = {
  rsvpTitle: "ඔබ අප සමඟ එක්වන්නේද?",
  thanksExpecting: "ස්තුතියි! අපි {count} දෙනෙකු බලාපොරොත්තු වෙමු.",
  thanksDeclined: "දන්වා සිටීම ගැන ස්තුතියි.",
  changeReply: "මගේ පිළිතුර වෙනස් කරන්න",
  accept: "සතුටින් පිළිගනිමි",
  decline: "කනගාටුවෙන් ප්‍රතික්ෂේප කරමි",
  howMany: "කී දෙනෙක් පැමිණෙනවාද?",
  messageCouple: "මංගල යුවළට පණිවිඩයක්",
  messageHost: "සත්කාරකයාට පණිවිඩයක්",
  optional: "(අත්‍යවශ්‍ය නොවේ)",
  sendReply: "පිළිතුර යවන්න",
  sending: "යවමින්...",
  savedAccept: "ඔබගේ පිළිතුර සුරැකිණි. ඔබ දැකීමට අපි බලා සිටිමු!",
  savedDecline: "ඔබගේ පිළිතුර සුරැකිණි. දන්වා සිටීම ගැන ස්තුතියි.",
  saveFailed: "ඔබගේ පිළිතුර සුරැකීමට නොහැකි විය.",
  directions: "මාර්ගය බලන්න",
  saveTheDate: "දිනය සුරකින්න",
  addToCalendar: "දින දර්ශනයට එක් කරන්න",
  otherCalendar: "Apple / Outlook දින දර්ශනය",
  openGift: "තෑගි පෙට්ටිය විවෘත කරන්න",
  closeGift: "වසන්න",
  giftQr: "තෑගි QR කේතය",
  yourWish: "ඔබේ සුභ පැතුම",
  sendWish: "සුභ පැතුම යවන්න",
  wishSent: "ස්තුතියි, ඔබේ සුභ පැතුම පිටුවට එක් විය.",
  wishFailed: "ඔබේ සුභ පැතුම යැවීමට නොහැකි විය.",
  days: "දින",
  hours: "පැය",
  minutes: "මිනිත්තු",
  seconds: "තත්පර",
  tapToOpen: "ඕනෑම තැනක ඔබන්න, හෝ Enter ඔබන්න",
  playMusic: "සංගීතය වාදනය කරන්න",
  pauseMusic: "සංගීතය නවත්වන්න",
  cover: "ආරාධනා පත්‍රයේ කවරය",
  downloadPdf: "ආරාධනා පත්‍රය PDF ලෙස බාගන්න",
  preparing: "සූදානම් කරමින්...",
  tryAgain: "නැවත උත්සාහ කරන්න",
  dear: "ආදරණීය {name},",
  andFamily: "{name} සහ පවුලේ අය",
  familyOf: "{name} පවුල",
  schedule: "වැඩසටහන",
  photo: "ඡායාරූපය",
  closePhoto: "ඡායාරූපය වසන්න",
  openInvitation: "ආරාධනා පත්‍රය විවෘත කරන්න",
};

const ta: Messages = {
  rsvpTitle: "எங்களுடன் இணைவீர்களா?",
  thanksExpecting: "நன்றி! நாங்கள் {count} பேரை எதிர்பார்க்கிறோம்.",
  thanksDeclined: "தெரியப்படுத்தியதற்கு நன்றி.",
  changeReply: "என் பதிலை மாற்று",
  accept: "மகிழ்ச்சியுடன் ஏற்கிறேன்",
  decline: "வருத்தத்துடன் மறுக்கிறேன்",
  howMany: "எத்தனை பேர் வருகிறீர்கள்?",
  messageCouple: "மணமக்களுக்கான செய்தி",
  messageHost: "விழா நடத்துபவருக்கான செய்தி",
  optional: "(விருப்பமானது)",
  sendReply: "பதிலை அனுப்பு",
  sending: "அனுப்புகிறது...",
  savedAccept: "உங்கள் பதில் சேமிக்கப்பட்டது. உங்களைக் காண ஆவலுடன் காத்திருக்கிறோம்!",
  savedDecline: "உங்கள் பதில் சேமிக்கப்பட்டது. தெரியப்படுத்தியதற்கு நன்றி.",
  saveFailed: "உங்கள் பதிலைச் சேமிக்க முடியவில்லை.",
  directions: "வழி காட்டு",
  saveTheDate: "தேதியைக் குறித்துக்கொள்ளுங்கள்",
  addToCalendar: "நாட்காட்டியில் சேர்",
  otherCalendar: "Apple / Outlook நாட்காட்டி",
  openGift: "பரிசுப் பெட்டியைத் திற",
  closeGift: "மூடு",
  giftQr: "பரிசு QR குறியீடு",
  yourWish: "உங்கள் வாழ்த்து",
  sendWish: "வாழ்த்தை அனுப்பு",
  wishSent: "நன்றி, உங்கள் வாழ்த்து பக்கத்தில் சேர்க்கப்பட்டது.",
  wishFailed: "உங்கள் வாழ்த்தை அனுப்ப முடியவில்லை.",
  days: "நாட்கள்",
  hours: "மணி",
  minutes: "நிமிடங்கள்",
  seconds: "விநாடிகள்",
  tapToOpen: "எங்கு வேண்டுமானாலும் தட்டவும் அல்லது Enter அழுத்தவும்",
  playMusic: "இசையை இயக்கு",
  pauseMusic: "இசையை நிறுத்து",
  cover: "அழைப்பிதழ் அட்டை",
  downloadPdf: "அழைப்பிதழை PDF ஆகப் பதிவிறக்கு",
  preparing: "தயாராகிறது...",
  tryAgain: "மீண்டும் முயற்சிக்கவும்",
  dear: "அன்புள்ள {name},",
  andFamily: "{name} மற்றும் குடும்பத்தினர்",
  familyOf: "{name} குடும்பம்",
  schedule: "நிகழ்ச்சி நிரல்",
  photo: "புகைப்படம்",
  closePhoto: "புகைப்படத்தை மூடு",
  openInvitation: "அழைப்பிதழைத் திற",
};

export const MESSAGES: Record<Language, Messages> = { en, si, ta };

/** All guest-facing wording for a language (English when the language is missing or unknown). */
export const messagesFor = (language: unknown): Messages => MESSAGES[normalizeLanguage(language)];

/** Fills {placeholders} in a message. */
export function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

/** Weekday names, Monday first, in the invitation's language ("Mo".."Su" in English). */
export function weekdayNames(language: unknown): string[] {
  const lang = normalizeLanguage(language);
  // 2024-01-01 was a Monday.
  return Array.from({ length: 7 }, (_, index) => {
    const name = new Intl.DateTimeFormat(dateLocale(lang), { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + index)));
    return lang === "en" ? name.slice(0, 2) : name;
  });
}
