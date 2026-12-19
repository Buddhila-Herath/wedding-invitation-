import { normalizeLanguage, type Language } from "./messages.ts";

/** The wording of the email a guest gets (invitation or reminder), in the invitation's language. */
export type EmailWords = {
  subjectWedding: string; // {couple}
  subjectEvent: string; // {phrase}
  sentenceWedding: string; // {couple}
  sentenceEvent: string; // {phrase}
  kickerWedding: string;
  kickerEvent: string;
  ask: string; // {link}
  button: string;
  privateLink: string;
  reminderSubjectWedding: string; // {couple}
  reminderSubjectEvent: string; // {phrase}
  reminderIntro: string;
  reminderAsk: string; // {link}
  reminderButton: string;
};

const en: EmailWords = {
  subjectWedding: "You're invited: {couple}'s wedding",
  subjectEvent: "You're invited: {phrase}",
  sentenceWedding: "You are invited to the wedding of {couple}.",
  sentenceEvent: "You are invited to {phrase}.",
  kickerWedding: "You are invited to the wedding of",
  kickerEvent: "You are invited to",
  ask: "Open your invitation and let us know if you can come: {link}",
  button: "Open your invitation",
  privateLink: "This link is just for you. Please do not forward it.",
  reminderSubjectWedding: "Reminder: please reply to {couple}'s wedding invitation",
  reminderSubjectEvent: "Reminder: please reply to the invitation to {phrase}",
  reminderIntro: "A friendly reminder: we have not heard from you yet. Please let us know if you can come.",
  reminderAsk: "Reply here: {link}",
  reminderButton: "Reply now",
};

const si: EmailWords = {
  subjectWedding: "ආරාධනා: {couple} ගේ මංගල උත්සවය",
  subjectEvent: "ආරාධනා: {phrase}",
  sentenceWedding: "{couple} ගේ මංගල උත්සවයට ඔබට ආරාධනා කරමු.",
  sentenceEvent: "{phrase} සඳහා ඔබට ආරාධනා කරමු.",
  kickerWedding: "මංගල උත්සවයට ආරාධනා",
  kickerEvent: "ආරාධනා",
  ask: "ඔබේ ආරාධනා පත්‍රය විවෘත කර ඔබට පැමිණිය හැකිදැයි අපට දන්වන්න: {link}",
  button: "ආරාධනා පත්‍රය විවෘත කරන්න",
  privateLink: "මෙම සබැඳිය ඔබ සඳහා පමණි. කරුණාකර වෙනත් අයට යවන්න එපා.",
  reminderSubjectWedding: "සිහිකැඳවීම: {couple} ගේ මංගල ආරාධනාවට පිළිතුරු දෙන්න",
  reminderSubjectEvent: "සිහිකැඳවීම: {phrase} ආරාධනාවට පිළිතුරු දෙන්න",
  reminderIntro: "ඔබගේ පිළිතුර තවම අපට ලැබී නැත. පැමිණිය හැකිදැයි කරුණාකර දන්වන්න.",
  reminderAsk: "මෙතැනින් පිළිතුරු දෙන්න: {link}",
  reminderButton: "දැන් පිළිතුරු දෙන්න",
};

const ta: EmailWords = {
  subjectWedding: "அழைப்பு: {couple} திருமணம்",
  subjectEvent: "அழைப்பு: {phrase}",
  sentenceWedding: "{couple} ஆகியோரின் திருமணத்திற்கு உங்களை அன்புடன் அழைக்கிறோம்.",
  sentenceEvent: "{phrase} நிகழ்வுக்கு உங்களை அன்புடன் அழைக்கிறோம்.",
  kickerWedding: "திருமண அழைப்பு",
  kickerEvent: "அழைப்பு",
  ask: "உங்கள் அழைப்பிதழைத் திறந்து, வர முடியுமா என்பதை எங்களுக்குத் தெரிவியுங்கள்: {link}",
  button: "அழைப்பிதழைத் திற",
  privateLink: "இந்த இணைப்பு உங்களுக்கு மட்டுமே. தயவுசெய்து வேறு யாருக்கும் அனுப்ப வேண்டாம்.",
  reminderSubjectWedding: "நினைவூட்டல்: {couple} திருமண அழைப்புக்குப் பதிலளிக்கவும்",
  reminderSubjectEvent: "நினைவூட்டல்: {phrase} அழைப்புக்குப் பதிலளிக்கவும்",
  reminderIntro: "உங்கள் பதில் இன்னும் எங்களுக்குக் கிடைக்கவில்லை. வர முடியுமா என்பதைத் தயவுசெய்து தெரிவியுங்கள்.",
  reminderAsk: "இங்கே பதிலளிக்கவும்: {link}",
  reminderButton: "இப்போது பதிலளிக்கவும்",
};

const WORDS: Record<Language, EmailWords> = { en, si, ta };

export const emailWords = (language: unknown): EmailWords => WORDS[normalizeLanguage(language)];
