// How fast and when the linked WhatsApp number may send. Pure functions, so the rules are tested without WhatsApp.
//
// The point of all of this: WhatsApp bans numbers that behave like a bulk sender. So messages go out strictly one
// at a time, with a random gap, longer rests, a daily cap and only in daytime hours. The floors below cannot be
// lowered by the environment, so a typo in a setting can never turn this into a blast.

export const FLOORS = { minDelayS: 15, maxDailyCap: 300 };

const number = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && value !== "" && value != null ? parsed : fallback;
};

/** "08:00-21:00" → { from: 8, until: 21 } (hours, may have minutes). Anything else → the default. */
export function parseSendHours(value) {
  const match = /^\s*(\d{1,2})(?::(\d{2}))?\s*-\s*(\d{1,2})(?::(\d{2}))?\s*$/.exec(String(value ?? ""));
  if (!match) return { from: 8, until: 21 };
  const from = Number(match[1]) + Number(match[2] ?? 0) / 60;
  const until = Number(match[3]) + Number(match[4] ?? 0) / 60;
  return from >= 0 && until <= 24 && from < until ? { from, until } : { from: 8, until: 21 };
}

/** The sending rules, from the environment, with safe limits. */
export function loadSettings(env = process.env) {
  const minDelayS = Math.max(FLOORS.minDelayS, number(env.WHATSAPP_MIN_DELAY_S, 30));
  const maxDelayS = Math.max(minDelayS, number(env.WHATSAPP_MAX_DELAY_S, 90));
  const restMinS = Math.max(60, number(env.WHATSAPP_REST_MIN_S, 300));
  const { from, until } = parseSendHours(env.WHATSAPP_SEND_HOURS);
  return {
    minDelayS,
    maxDelayS,
    restEvery: Math.max(1, Math.trunc(number(env.WHATSAPP_REST_EVERY, 15))),
    restMinS,
    restMaxS: Math.max(restMinS, number(env.WHATSAPP_REST_MAX_S, 600)),
    dailyCap: Math.min(FLOORS.maxDailyCap, Math.max(1, Math.trunc(number(env.WHATSAPP_DAILY_CAP, 100)))),
    sendFrom: from,
    sendUntil: until,
    timeZone: env.WHATSAPP_TIMEZONE || "Asia/Colombo",
    typingMinMs: 3000,
    typingMaxMs: 8000,
    // A number that is not on WhatsApp is only a lookup, so it needs a much shorter pause.
    lookupMinS: 5,
    lookupMaxS: 15,
    failureLimit: 3,
  };
}

export const between = (min, max, rand = Math.random) => min + (max - min) * rand();

function parts(date, timeZone) {
  const out = {};
  for (const part of new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date)) out[part.type] = part.value;
  return out;
}

/** The calendar day in the sender's time zone, "2026-12-19". The daily cap resets at midnight there. */
export function localDay(date, timeZone) {
  const { year, month, day } = parts(date, timeZone);
  return `${year}-${month}-${day}`;
}

/** Whether messages may go out right now. Outside the window they simply wait in the queue. */
export function withinSendWindow(date, settings) {
  const { hour, minute } = parts(date, settings.timeZone);
  const now = Number(hour) + Number(minute) / 60;
  return now >= settings.sendFrom && now < settings.sendUntil;
}

/** How long to wait before the next message, after one was sent. Every `restEvery` messages it is a longer rest. */
export function nextGap(settings, sentSinceRest, rand = Math.random) {
  const rest = sentSinceRest + 1 >= settings.restEvery;
  const seconds = rest ? between(settings.restMinS, settings.restMaxS, rand) : between(settings.minDelayS, settings.maxDelayS, rand);
  return { ms: Math.round(seconds * 1000), rest };
}

/** Shorter pause after a number turned out not to be on WhatsApp (nothing was sent). */
export function lookupGap(settings, rand = Math.random) {
  return Math.round(between(settings.lookupMinS, settings.lookupMaxS, rand) * 1000);
}

/**
 * What the worker tells the app about its own rules (stored on the session record), so the app can show
 * "about 12 minutes" and the daily limit without sharing code with the worker.
 */
export function publishedLimits(settings) {
  return {
    dailyCap: settings.dailyCap,
    avgGapS: Math.round((settings.minDelayS + settings.maxDelayS) / 2),
    restEvery: settings.restEvery,
    restAvgS: Math.round((settings.restMinS + settings.restMaxS) / 2),
    sendFrom: settings.sendFrom,
    sendUntil: settings.sendUntil,
    timeZone: settings.timeZone,
  };
}
