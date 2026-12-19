// Sends the web app's queued WhatsApp messages from one linked WhatsApp number, ONE AT A TIME.
//
// It talks to the app only through MongoDB (the same database), so it needs no public address: run it on any
// computer that can reach the database and the internet. Messages wait in the queue while it is off.
//
// First run: start it, open the admin page "WhatsApp", scan the QR code with the phone
// (WhatsApp > Settings > Linked devices > Link a device). The login is kept in WHATSAPP_SESSION_DIR.
//
// Env: MONGODB_URI (same as the web app). Optional: WHATSAPP_SESSION_DIR, PUPPETEER_EXECUTABLE_PATH (use an
// installed Chrome), WHATSAPP_MIN_DELAY_S, WHATSAPP_MAX_DELAY_S, WHATSAPP_DAILY_CAP, WHATSAPP_SEND_HOURS,
// WHATSAPP_REST_EVERY, WHATSAPP_TIMEZONE (see pacing.mjs for the defaults and the safety floors).
//
// WhatsApp Web automation is unofficial and against WhatsApp's terms: the number can be banned, however slowly this sends.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { MongoClient } from "mongodb";
import pkg from "whatsapp-web.js";
import { loadSettings, publishedLimits } from "./pacing.mjs";
import { processNext, recoverInterrupted } from "./queue.mjs";

const { Client, LocalAuth } = pkg;
const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI is not set. Use the same value as the web app.");
  process.exit(1);
}

/**
 * The browser WhatsApp Web runs in: PUPPETEER_EXECUTABLE_PATH if set, else the one puppeteer downloaded, else a Chrome,
 * Edge or Chromium already installed on this computer (so the 170 MB download is not needed).
 */
async function browserPath() {
  if (process.env.PUPPETEER_EXECUTABLE_PATH) return process.env.PUPPETEER_EXECUTABLE_PATH;
  try {
    const bundled = (await import("puppeteer")).default.executablePath();
    if (bundled && existsSync(bundled)) return bundled;
  } catch {
    // Not downloaded; look for an installed browser below.
  }
  const { PROGRAMFILES, "PROGRAMFILES(X86)": programFilesX86, LOCALAPPDATA } = process.env;
  const installed = [
    PROGRAMFILES && `${PROGRAMFILES}\\Google\\Chrome\\Application\\chrome.exe`,
    programFilesX86 && `${programFilesX86}\\Google\\Chrome\\Application\\chrome.exe`,
    LOCALAPPDATA && `${LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
    programFilesX86 && `${programFilesX86}\\Microsoft\\Edge\\Application\\msedge.exe`,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  ];
  return installed.find((path) => path && existsSync(path));
}

/**
 * WhatsApp Web will not start for the library's built-in (old) browser identity or one that says "HeadlessChrome",
 * so use the real version of the browser in use, minus the word Headless. WHATSAPP_USER_AGENT overrides it.
 */
async function browserUserAgent(executablePath) {
  if (process.env.WHATSAPP_USER_AGENT) return process.env.WHATSAPP_USER_AGENT;
  const { default: puppeteer } = await import("puppeteer");
  const probe = await puppeteer.launch({ headless: true, executablePath, args: ["--no-sandbox", "--disable-setuid-sandbox"] });
  try {
    return (await probe.userAgent()).replace("HeadlessChrome", "Chrome");
  } finally {
    await probe.close();
  }
}

const settings = loadSettings();
const executablePath = await browserPath();
if (!executablePath) {
  console.error("No browser found. Install Google Chrome, or set PUPPETEER_EXECUTABLE_PATH to a Chrome/Chromium program, or run: npx puppeteer browsers install chrome");
  process.exit(1);
}
const userAgent = await browserUserAgent(executablePath);
console.log(`Browser: ${executablePath}`);
const sessionDir = process.env.WHATSAPP_SESSION_DIR || fileURLToPath(new URL("./.wwebjs_auth", import.meta.url));
const cacheDir = fileURLToPath(new URL("./.wwebjs_cache/", import.meta.url));
const mongo = new MongoClient(uri);
await mongo.connect();
const db = mongo.db();
const sessions = db.collection("whatsapp_session");
const SESSION_ID = "primary";

const update = (set = {}, unset = {}) => sessions.updateOne(
  { _id: SESSION_ID },
  { ...(Object.keys(set).length ? { $set: set } : {}), ...(Object.keys(unset).length ? { $unset: unset } : {}) },
  { upsert: true },
);

let client = null;
let connected = false;
let restarting = false;
let stopping = false;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function start() {
  connected = false;
  await update({ state: "connecting", limits: publishedLimits(settings), heartbeatAt: new Date() }, { qr: 1, qrAt: 1, number: 1 });
  client = new Client({
    authStrategy: new LocalAuth({ dataPath: sessionDir }),
    // Pinned to this folder: the library's default is relative to wherever the worker was started from.
    webVersionCache: { type: "local", path: cacheDir },
    userAgent,
    puppeteer: {
      headless: true,
      executablePath,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
    },
  });
  const mine = client;
  client.on("qr", (qr) => {
    if (mine !== client) return;
    console.log("Scan the QR code on the admin page WhatsApp.");
    update({ state: "qr", qr, qrAt: new Date() }).catch(console.error);
  });
  client.on("authenticated", () => console.log("WhatsApp login accepted."));
  client.on("auth_failure", (reason) => {
    console.error("WhatsApp login failed:", reason);
    restart("login failed").catch(console.error);
  });
  client.on("ready", () => {
    if (mine !== client) return;
    connected = true;
    const number = String(client.info?.wid?.user ?? "");
    console.log(`WhatsApp is ready${number ? ` as +${number}` : ""}.`);
    update({ state: "ready", number, failures: 0 }, { qr: 1, qrAt: 1, pausedReason: 1 }).catch(console.error);
  });
  client.on("disconnected", (reason) => {
    if (mine !== client) return;
    console.log("WhatsApp disconnected:", reason);
    restart(String(reason)).catch(console.error);
  });
  await client.initialize().catch((error) => {
    console.error("Could not start WhatsApp Web:", error?.message ?? error);
    return restart("start failed");
  });
}

/** Closes the current browser and starts a fresh one (a new QR appears if the login is gone). */
async function restart(reason, wait = 10_000) {
  if (restarting || stopping) return;
  restarting = true;
  connected = false;
  const old = client;
  client = null;
  await update({ state: "disconnected", pausedReason: `Not connected (${reason}). Reconnecting…` }, { qr: 1, qrAt: 1, number: 1 }).catch(console.error);
  await old?.destroy().catch(() => undefined);
  await sleep(wait);
  restarting = false;
  if (!stopping) await start();
}

async function logout() {
  const old = client;
  if (!old || !connected) return restart("logged out", 1000);
  try {
    await old.logout();
  } catch (error) {
    console.error("Logging out failed:", error?.message ?? error);
  }
  // Starting again shows a fresh QR code, so a different number can be linked.
  await restart("logged out", 2000);
}

/** Handles what the admin asked for on the page, and keeps the "worker is alive" mark fresh. */
async function heartbeat() {
  const session = (await sessions.findOneAndUpdate({ _id: SESSION_ID }, { $set: { heartbeatAt: new Date() } }, { upsert: true, returnDocument: "after" })) ?? {};
  if (session.qr && session.qrAt && Date.now() - new Date(session.qrAt).getTime() > 90_000 && session.state === "qr") {
    await update({}, { qr: 1, qrAt: 1 });
  }
  if (!session.command) return;
  await update({}, { command: 1 });
  if (session.command === "pause" && session.state === "ready") await update({ state: "paused", pausedReason: "Paused by the admin." });
  else if (session.command === "resume" && session.state === "paused") await update({ state: "ready", failures: 0 }, { pausedReason: 1 });
  else if (session.command === "logout") await logout();
}

async function loop() {
  while (!stopping) {
    try {
      await heartbeat();
      if (client && connected) {
        const result = await processNext({ client, db, settings });
        if (result.status === "sent" || result.status === "failed") console.log(`Message ${result.status}${result.reason ? ` (${result.reason})` : ""}.`);
      }
    } catch (error) {
      console.error("Worker loop error:", error?.message ?? error);
    }
    await sleep(5000);
  }
}

async function stop() {
  if (stopping) return;
  stopping = true;
  console.log("Stopping…");
  await update({ state: "disconnected", pausedReason: "The sending worker is off." }, { qr: 1, qrAt: 1 }).catch(() => undefined);
  await client?.destroy().catch(() => undefined);
  await mongo.close().catch(() => undefined);
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

// The WhatsApp library keeps working on the browser for a moment after it closes or logs out, and those leftover calls fail with
// nothing to catch them. That must never take the whole worker (and the queue) down: log it and start a fresh browser instead.
const BROWSER_GONE = /detached Frame|Target closed|Session closed|Execution context was destroyed|Protocol error|Navigating frame was detached|Connection closed/i;
const survive = (kind) => (error) => {
  const text = String(error?.message ?? error);
  console.error(`${kind} (the worker keeps running):`, text.split("\n")[0]);
  if (BROWSER_GONE.test(text)) restart("browser closed").catch(console.error);
};
process.on("unhandledRejection", survive("Unhandled error"));
process.on("uncaughtException", survive("Uncaught error"));

const recovered = await recoverInterrupted(db);
if (recovered) console.log(`${recovered} message(s) were interrupted by the last stop and marked failed (not resent).`);
console.log(`Sending rules: ${settings.minDelayS}-${settings.maxDelayS}s apart, rest every ${settings.restEvery}, up to ${settings.dailyCap}/day, ${settings.sendFrom}:00-${settings.sendUntil}:00 ${settings.timeZone}.`);
void loop();
await start();
