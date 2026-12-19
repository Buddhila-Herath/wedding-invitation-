import assert from "node:assert/strict";
import test from "node:test";
import { builtInWording, chooseWording, cleanAdminWording, renderWhatsAppMessage, wordingProblem } from "../../lib/i18n/whatsapp.ts";
import { between, FLOORS, localDay, lookupGap, loadSettings, nextGap, parseSendHours, publishedLimits, withinSendWindow } from "../../whatsapp-worker/pacing.mjs";

const wedding = { eventType: "wedding", groomName: "Kasun", brideName: "Nadeesha", language: "en" };
const guest = { guestType: "individual", primaryGuestName: "Sandun" };
const link = "https://example.com/invite/abc";

test("the built-in wording names the guest, the couple and the link", () => {
  const text = renderWhatsAppMessage({ kind: "invitation", site: wedding, guest, link });
  assert.match(text, /Hello Sandun/);
  assert.match(text, /wedding of Kasun & Nadeesha/);
  assert.ok(text.endsWith(link));
  assert.doesNotMatch(text, /\{\w+\}/, "no placeholder is left unfilled");
});

test("events use the event phrase, and reminders ask for a reply", () => {
  const event = { eventType: "birthday", hostName: "Nadeesha", language: "en" };
  assert.match(renderWhatsAppMessage({ kind: "invitation", site: event, guest, link }), /invited to Nadeesha's Birthday/);
  assert.match(renderWhatsAppMessage({ kind: "reminder", site: wedding, guest, link }), /not heard from you yet/);
});

test("Sinhala and Tamil sites get their own built-in wording", () => {
  for (const language of ["si", "ta"]) {
    for (const kind of ["invitation", "reminder"]) {
      for (const isWeddingSite of [true, false]) {
        const text = builtInWording(language, kind, isWeddingSite);
        assert.equal(wordingProblem(text), null, `${language} ${kind} is valid wording`);
        assert.doesNotMatch(text, /Hello|invited to/, `${language} ${kind} is not English`);
      }
    }
  }
  assert.match(renderWhatsAppMessage({ kind: "invitation", site: { ...wedding, language: "si" }, guest, link }), /Kasun & Nadeesha/);
});

test("a couple's own wording wins over the admin's, which wins over the built-in text", () => {
  const admin = { en: { invitation: "Admin says hi {guest}: {link}" } };
  const mine = "Our own words for {guest} about {couple}: {link}";
  assert.equal(renderWhatsAppMessage({ kind: "invitation", site: wedding, guest, link, admin }), `Admin says hi Sandun: ${link}`);
  assert.equal(renderWhatsAppMessage({ kind: "invitation", site: wedding, guest, link, admin, couple: mine }), `Our own words for Sandun about Kasun & Nadeesha: ${link}`);
  // The admin's English text is not used for a Sinhala site.
  assert.match(renderWhatsAppMessage({ kind: "invitation", site: { ...wedding, language: "si" }, guest, link, admin }), /ආයුබෝවන්/);
  // A reminder is not the invitation text.
  assert.doesNotMatch(renderWhatsAppMessage({ kind: "reminder", site: wedding, guest, link, admin }), /Admin says hi/);
});

test("saved wording that is no longer valid is skipped instead of breaking a send", () => {
  assert.equal(chooseWording({ kind: "invitation", wedding: true, couple: "no link in here at all", admin: { en: { invitation: "{nope} {link}" } } }), builtInWording("en", "invitation", true));
});

test("wording must include the link, only known placeholders, and a sane length", () => {
  assert.match(wordingProblem("Hello {guest}, come to {couple}'s wedding"), /\{link\}/);
  assert.match(wordingProblem("Hello {name}: {link}"), /\{name\} is not a known placeholder/);
  assert.match(wordingProblem("hi {link}"), /at least/);
  assert.match(wordingProblem(`${"a".repeat(800)} {link}`), /under/);
  assert.equal(wordingProblem("Hello {guest}, open {link} please"), null);
  assert.ok(wordingProblem(42));
});

test("a guest's name cannot inject a placeholder or control characters into the message", () => {
  const sneaky = { guestType: "individual", primaryGuestName: "{link}\u0007 Evil\n\nname" };
  const text = renderWhatsAppMessage({ kind: "invitation", site: wedding, guest: sneaky, link });
  assert.equal(text.split(link).length, 2, "the link appears exactly once");
  assert.doesNotMatch(text, /\u0007/);
});

test("admin wording is validated per language and kind; empty boxes mean 'use the built-in text'", () => {
  const ok = cleanAdminWording({ en: { invitation: "  Hi {guest}\r\n\r\n\r\n\r\nOpen {link}  ", reminder: "   " }, si: {} });
  assert.equal(ok.error, undefined);
  assert.deepEqual(ok.wording, { en: { invitation: "Hi {guest}\n\nOpen {link}" } });
  assert.match(cleanAdminWording({ fr: {} }).error, /Unknown language/);
  assert.match(cleanAdminWording({ en: { greeting: "x" } }).error, /Unknown message/);
  assert.match(cleanAdminWording({ en: { invitation: "Hello there, no link here" } }).error, /EN invitation: .*\{link\}/);
  assert.ok(cleanAdminWording("text").error);
  assert.ok(cleanAdminWording(null).error);
});

// ---- pacing -----------------------------------------------------------------------------------------------

test("sending rules have defaults and cannot be turned into a blast by a bad setting", () => {
  const defaults = loadSettings({});
  assert.deepEqual([defaults.minDelayS, defaults.maxDelayS, defaults.restEvery, defaults.dailyCap], [30, 90, 15, 100]);
  const reckless = loadSettings({ WHATSAPP_MIN_DELAY_S: "0", WHATSAPP_MAX_DELAY_S: "1", WHATSAPP_DAILY_CAP: "100000", WHATSAPP_REST_EVERY: "0", WHATSAPP_REST_MIN_S: "1" });
  assert.equal(reckless.minDelayS, FLOORS.minDelayS, "never faster than the floor");
  assert.ok(reckless.maxDelayS >= reckless.minDelayS);
  assert.equal(reckless.dailyCap, FLOORS.maxDailyCap);
  assert.ok(reckless.restEvery >= 1);
  assert.ok(reckless.restMinS >= 60);
  assert.equal(loadSettings({ WHATSAPP_MIN_DELAY_S: "abc" }).minDelayS, 30, "junk falls back to the default");
});

test("send hours parse and fall back safely", () => {
  assert.deepEqual(parseSendHours("09:30-20:00"), { from: 9.5, until: 20 });
  assert.deepEqual(parseSendHours("8-21"), { from: 8, until: 21 });
  for (const bad of ["", "nonsense", "21:00-08:00", "0-25", undefined]) assert.deepEqual(parseSendHours(bad), { from: 8, until: 21 });
});

test("messages are only sent inside the send window, in the sender's time zone", () => {
  const settings = loadSettings({ WHATSAPP_SEND_HOURS: "08:00-21:00", WHATSAPP_TIMEZONE: "Asia/Colombo" });
  // Colombo is UTC+5:30.
  assert.equal(withinSendWindow(new Date("2026-12-19T02:29:00Z"), settings), false, "07:59 in Colombo");
  assert.equal(withinSendWindow(new Date("2026-12-19T02:30:00Z"), settings), true, "08:00 in Colombo");
  assert.equal(withinSendWindow(new Date("2026-12-19T15:29:00Z"), settings), true, "20:59 in Colombo");
  assert.equal(withinSendWindow(new Date("2026-12-19T15:30:00Z"), settings), false, "21:00 in Colombo");
  assert.equal(withinSendWindow(new Date("2026-12-19T22:00:00Z"), settings), false, "03:30 in Colombo");
});

test("the daily counter rolls over at midnight in the sender's time zone", () => {
  assert.equal(localDay(new Date("2026-12-19T18:29:00Z"), "Asia/Colombo"), "2026-12-19");
  assert.equal(localDay(new Date("2026-12-19T18:30:00Z"), "Asia/Colombo"), "2026-12-20");
});

test("gaps are random within the range, with a longer rest after every batch", () => {
  const settings = loadSettings({});
  const low = nextGap(settings, 0, () => 0);
  const high = nextGap(settings, 0, () => 0.999999);
  assert.equal(low.ms, settings.minDelayS * 1000);
  assert.ok(high.ms > low.ms && high.ms <= settings.maxDelayS * 1000);
  assert.equal(low.rest, false);
  const rest = nextGap(settings, settings.restEvery - 1, () => 0);
  assert.equal(rest.rest, true);
  assert.equal(rest.ms, settings.restMinS * 1000);
  assert.ok(lookupGap(settings, () => 0) < settings.minDelayS * 1000, "a lookup of a number not on WhatsApp is quick");
  assert.equal(between(10, 20, () => 0.5), 15);
});

test("the worker publishes its rules for the admin page", () => {
  const limits = publishedLimits(loadSettings({}));
  assert.deepEqual(limits, { dailyCap: 100, avgGapS: 60, restEvery: 15, restAvgS: 450, sendFrom: 8, sendUntil: 21, timeZone: "Asia/Colombo" });
});
