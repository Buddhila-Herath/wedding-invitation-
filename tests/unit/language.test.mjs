import assert from "node:assert/strict";
import test from "node:test";
import { LANGUAGES, MESSAGES, dateLocale, fill, isTranslated, messagesFor, normalizeLanguage, weekdayNames } from "../../lib/i18n/messages.ts";
import { emailWords } from "../../lib/i18n/email.ts";
import { createGreeting, guestDisplayName, invitationGuestName } from "../../lib/guests/greetings.ts";
import { invitationEmail } from "../../lib/guests/invitation-email.ts";
import { defaultInviteMessage } from "../../lib/wedding/events.ts";
import { VIEW_WINDOW_MS, viewUpdate } from "../../lib/guests/views.ts";
import { engagement } from "../../lib/guests/insights.ts";

test("only English, Sinhala and Tamil exist, and anything else is English", () => {
  assert.deepEqual([...LANGUAGES], ["en", "si", "ta"]);
  for (const bad of [undefined, null, "", "fr", "SI", 5, {}]) assert.equal(normalizeLanguage(bad), "en");
  assert.equal(normalizeLanguage("si"), "si");
  assert.equal(isTranslated("ta"), true);
  assert.equal(isTranslated("en"), false);
  assert.equal(isTranslated(undefined), false);
});

test("every language has every message, with no blanks", () => {
  const keys = Object.keys(MESSAGES.en).sort();
  for (const language of LANGUAGES) {
    assert.deepEqual(Object.keys(MESSAGES[language]).sort(), keys, `${language} has the same keys`);
    for (const key of keys) assert.ok(MESSAGES[language][key].trim(), `${language}.${key} is not empty`);
  }
  // Sinhala and Tamil are really translated, not copies of the English.
  for (const key of keys) {
    if (["otherCalendar"].includes(key)) continue;
    assert.notEqual(MESSAGES.si[key], MESSAGES.en[key], `si.${key} is translated`);
    assert.notEqual(MESSAGES.ta[key], MESSAGES.en[key], `ta.${key} is translated`);
  }
  // Placeholders survive translation.
  for (const language of LANGUAGES) {
    assert.match(MESSAGES[language].thanksExpecting, /\{count\}/);
    assert.match(MESSAGES[language].dear, /\{name\}/);
    assert.match(MESSAGES[language].familyOf, /\{name\}/);
    assert.match(MESSAGES[language].andFamily, /\{name\}/);
  }
});

test("fill replaces named placeholders and leaves unknown ones", () => {
  assert.equal(fill("We expect {count} guests {x}", { count: 3 }), "We expect 3 guests {x}");
  assert.equal(fill(messagesFor("si").thanksExpecting, { count: 4 }).includes("4"), true);
});

test("dates and weekdays follow the language", () => {
  assert.equal(dateLocale("si"), "si-LK");
  assert.equal(dateLocale("ta"), "ta-LK");
  assert.equal(dateLocale("whatever"), "en");
  assert.deepEqual(weekdayNames("en"), ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]);
  assert.equal(weekdayNames("si").length, 7);
  assert.equal(new Set(weekdayNames("ta")).size, 7);
  assert.notDeepEqual(weekdayNames("si"), weekdayNames("en"));
  const day = new Date("2027-06-15T00:00:00Z").toLocaleDateString(dateLocale("si"), { month: "long", timeZone: "UTC" });
  assert.match(day, /[඀-෿]/, "the month is written in Sinhala letters");
});

test("greetings: English is unchanged, Sinhala and Tamil are their own", () => {
  const person = { guestType: "individual", primaryGuestName: "Sandun" };
  assert.equal(createGreeting(person), "Dear Sandun,");
  assert.equal(createGreeting(person, "en"), "Dear Sandun,");
  assert.equal(createGreeting(person, "si"), "ආදරණීය Sandun,");
  assert.equal(createGreeting(person, "ta"), "அன்புள்ள Sandun,");
  const couple = { guestType: "couple", primaryGuestName: "A", secondaryGuestName: "B" };
  assert.equal(createGreeting(couple, "si"), "ආදරණීය A & B,");
  assert.equal(createGreeting({ guestType: "family", primaryGuestName: "Kamal" }), "Dear Kamal and Family,");
  assert.match(createGreeting({ guestType: "family", primaryGuestName: "Kamal" }, "ta"), /Kamal மற்றும் குடும்பத்தினர்/);
  assert.equal(invitationGuestName({ guestType: "family", primaryGuestName: "K", familyName: "Perera" }), "Perera Family");
  assert.equal(invitationGuestName({ guestType: "family", primaryGuestName: "K", familyName: "Perera" }, "si"), "Perera පවුල");
  assert.equal(invitationGuestName({ guestType: "family", primaryGuestName: "K", familyName: "Perera" }, "ta"), "Perera குடும்பம்");
  // A name that already says "family" is not doubled, in any language.
  assert.equal(invitationGuestName({ guestType: "family", primaryGuestName: "K", familyName: "Perera පවුල" }, "si"), "Perera පවුල");
  assert.equal(invitationGuestName({ guestType: "family", primaryGuestName: "K", familyName: "Silva Family" }), "Silva Family");
  assert.equal(guestDisplayName({ guestType: "family", primaryGuestName: "K", familyName: "Perera" }), "Perera Family", "dashboards stay English");
});

test("the suggested invitation sentence exists in all three languages", () => {
  for (const type of ["wedding", "birthday", "conference"]) {
    const english = defaultInviteMessage({ eventType: type });
    assert.match(english, /\{guestName\}/);
    for (const language of ["si", "ta"]) {
      const text = defaultInviteMessage({ eventType: type }, language);
      assert.match(text, /\{guestName\}/);
      assert.notEqual(text, english);
      assert.match(text, /[඀-෿஀-௿]/);
    }
  }
  assert.match(defaultInviteMessage({ eventType: "wedding" }, "si"), /\{groomName\}.*\{brideName\}/);
  assert.equal(defaultInviteMessage({ eventType: "wedding" }), defaultInviteMessage({ eventType: "wedding" }, "en"));
});

const site = { guestName: "Sandun", eventType: "wedding", groomName: "Kasun", brideName: "Nadeesha", date: "2027-06-15", venueName: "Garden", link: "https://x.test/invite/abc" };

test("the invitation email is unchanged in English and translated otherwise", () => {
  const mail = invitationEmail(site);
  assert.equal(mail.subject, "You're invited: Kasun & Nadeesha's wedding");
  assert.match(mail.text, /^Dear Sandun,/);
  assert.match(mail.text, /Open your invitation and let us know if you can come: https:\/\/x\.test\/invite\/abc/);
  assert.match(mail.html, /Open your invitation<\/a>/);
  const si = invitationEmail({ ...site, guestName: "Sandun", language: "si" });
  assert.match(si.subject, /ආරාධනා/);
  assert.match(si.text, /^ආදරණීය Sandun,/);
  assert.match(si.html, /ආරාධනා පත්‍රය විවෘත කරන්න/);
  const ta = invitationEmail({ ...site, language: "ta" });
  assert.match(ta.subject, /அழைப்பு/);
  assert.match(ta.html, /அழைப்பிதழைத் திற/);
  assert.ok(si.text.includes("https://x.test/invite/abc") && ta.text.includes("https://x.test/invite/abc"));
});

test("the reminder email asks for a reply and says it is a reminder", () => {
  const mail = invitationEmail({ ...site, reminder: true });
  assert.match(mail.subject, /^Reminder: please reply to Kasun & Nadeesha's wedding invitation/);
  assert.match(mail.text, /not heard from you yet/);
  assert.match(mail.html, /Reply now<\/a>/);
  assert.doesNotMatch(mail.html, /Open your invitation<\/a>/);
  const si = invitationEmail({ ...site, reminder: true, language: "si" });
  assert.match(si.subject, /සිහිකැඳවීම/);
  assert.match(si.html, /දැන් පිළිතුරු දෙන්න/);
  const event = invitationEmail({ ...site, eventType: "birthday", hostName: "Nadeesha", reminder: true });
  assert.match(event.subject, /^Reminder: please reply to the invitation to/);
  assert.equal(emailWords("zz").button, "Open your invitation");
});

test("a guest's name in an email cannot inject markup in any language", () => {
  const mail = invitationEmail({ ...site, guestName: "<img src=x onerror=1>", language: "ta", reminder: true });
  assert.doesNotMatch(mail.html, /<img/);
});

test("opening a link counts one visit per half hour", () => {
  const now = new Date("2027-01-01T10:00:00Z");
  const [stage] = viewUpdate(now);
  const { viewCount, firstViewedAt, lastViewedAt } = stage.$set;
  // First open: no last view stored, so the condition is false and the count goes up by one.
  assert.equal(viewCount.$cond[0].$gt[1].getTime(), now.getTime() - VIEW_WINDOW_MS);
  assert.deepEqual(firstViewedAt, { $ifNull: ["$firstViewedAt", now] });
  assert.deepEqual(lastViewedAt.$cond[2], now);
  assert.deepEqual(viewCount.$cond[2], { $add: [{ $ifNull: ["$viewCount", 0] }, 1] });
});

test("invitation numbers: opens, replies and who to remind", () => {
  const none = engagement([]);
  assert.equal(none.invited, 0);
  assert.equal(none.openRate, 0);
  assert.equal(none.replyRateAmongOpened, 0);

  const result = engagement([
    { rsvpStatus: "accepted", rsvpCount: 3, viewCount: 2 },
    { rsvpStatus: "declined", viewCount: 1 },
    { rsvpStatus: "pending", viewCount: 4 }, // opened, no reply
    { rsvpStatus: "pending" }, // never opened
    { rsvpStatus: "pending", viewCount: 0 },
    { rsvpStatus: "accepted", rsvpCount: 1 }, // replied before opens were counted: still opened
    { invitationStatus: "revoked", rsvpStatus: "accepted", rsvpCount: 9, viewCount: 5 }, // cancelled links do not count
  ]);
  assert.equal(result.invited, 6);
  assert.equal(result.opened, 4);
  assert.equal(result.replied, 3);
  assert.equal(result.accepted, 2);
  assert.equal(result.declined, 1);
  assert.equal(result.waiting, 3);
  assert.equal(result.openedNoReply, 1);
  assert.equal(result.neverOpened, 2);
  assert.equal(result.people, 4);
  assert.equal(result.openRate, 67);
  assert.equal(result.replyRate, 50);
  assert.equal(result.replyRateAmongOpened, 75);
});
