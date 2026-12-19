// Integration test for WhatsApp through the linked number (WHATSAPP_PROVIDER=web).
// Starts the built app against a throwaway database and plays the worker with a fake WhatsApp client,
// so no real message is ever sent. Run `npm run build` first, with MongoDB up (`npm run db:local`).
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import net from "node:net";
import { MongoClient, ObjectId } from "mongodb";
import mongoose from "mongoose";
import { loadSettings } from "../../whatsapp-worker/pacing.mjs";
import { processNext } from "../../whatsapp-worker/queue.mjs";

const sourceUri = process.env.MONGODB_URI;
if (!sourceUri) throw new Error("Set MONGODB_URI before running integration tests.");
const url = new URL(sourceUri);
url.pathname = `/wi_wa_${randomBytes(10).toString("hex")}`;
const testUri = url.toString();
const email = `admin-${randomBytes(6).toString("hex")}@example.test`;
const password = `Test-${randomBytes(18).toString("base64url")}!`;

const listener = net.createServer();
await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
const port = listener.address().port;
await new Promise((resolve) => listener.close(resolve));
const baseUrl = `http://localhost:${port}`;

const appEnv = {
  ...process.env,
  MONGODB_URI: testUri,
  SESSION_SECRET: randomBytes(48).toString("base64url"),
  APP_URL: baseUrl,
  ADMIN_NAME: "Integration Admin",
  ADMIN_EMAIL: email,
  ADMIN_PASSWORD: password,
  NODE_ENV: "production",
  EMAIL_DOMAIN_CHECK: "off",
  // The linked number, not Meta: there is deliberately no WhatsApp token here.
  WHATSAPP_PROVIDER: "web",
  WHATSAPP_TOKEN: "",
  WHATSAPP_PHONE_NUMBER_ID: "",
  SEND_DAILY_CAP: "6",
  REALTIME_PROVIDER: "none",
};

let server;
let output = "";
let cookie = "";
const run = (args, env) => new Promise((resolve, reject) => {
  const child = spawn(process.execPath, args, { env, stdio: ["ignore", "pipe", "pipe"] });
  let text = "";
  child.stdout.on("data", (chunk) => { text += chunk; });
  child.stderr.on("data", (chunk) => { text += chunk; });
  child.on("exit", (code) => (code === 0 ? resolve(text) : reject(new Error(text))));
});
const call = (path, { method = "GET", data, auth = cookie } = {}) => fetch(`${baseUrl}${path}`, {
  method,
  headers: { origin: baseUrl, ...(data === undefined ? {} : { "content-type": "application/json" }), ...(auth ? { cookie: auth } : {}) },
  body: data === undefined ? undefined : JSON.stringify(data),
});
const api = async (path, options) => {
  const response = await call(path, options);
  return { status: response.status, body: await response.json() };
};
const tokenOf = (text) => /\/invite\/([A-Za-z0-9_-]{43})/.exec(text)?.[1];

/** What the worker would do with WhatsApp: record the message and say it went out. */
const sentMessages = [];
const fakeWhatsApp = {
  async getNumberId(number) { return { _serialized: `${number}@c.us` }; },
  async getChatById() { return { sendStateTyping: async () => undefined, clearState: async () => undefined }; },
  async sendMessage(id, text) { sentMessages.push({ id, text }); },
};
const settings = loadSettings({ WHATSAPP_DAILY_CAP: "50" });
// 11:30 in Colombo, inside the sending window.
const NOON = new Date("2026-12-19T06:00:00Z");
let workerClock = NOON.getTime();
/** Lets the worker take one turn, after the gap since its last message has passed. */
async function workerTurn(db) {
  workerClock += 10 * 60_000;
  return processNext({ client: fakeWhatsApp, db, settings, now: () => new Date(workerClock), rand: () => 0, sleep: async () => undefined });
}

try {
  await run(["scripts/create-admin.mjs"], appEnv);
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], { env: appEnv, stdio: ["ignore", "pipe", "pipe"] });
  server.stdout.on("data", (chunk) => { output += chunk; });
  server.stderr.on("data", (chunk) => { output += chunk; });
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (server.exitCode !== null) throw new Error("The app exited during startup.");
    try { if ((await fetch(`${baseUrl}/api/wedding`)).ok) break; } catch { /* not listening yet */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
    assert(attempt < 79, "The app did not become ready.");
  }

  const login = await call("/api/auth/login", { method: "POST", data: { email, password }, auth: "" });
  assert.equal(login.status, 200, "Admin login failed.");
  cookie = login.headers.getSetCookie().find((line) => line.startsWith("__Host-wedding_admin_access=")).split(";")[0];

  await mongoose.connect(testUri);
  const raw = mongoose.connection.db;
  const worker = new MongoClient(testUri);
  await worker.connect();
  const workerDb = worker.db();

  const site = await api("/api/admin/weddings", { method: "POST", data: { groomName: "Alex", brideName: "Olivia", templateId: "classic-gold" } });
  const weddingId = site.body.data.wedding.id;
  const addGuest = async (name, extra = {}, id = weddingId) => (await api("/api/admin/guests", { method: "POST", data: { weddingId: id, guestType: "individual", primaryGuestName: name, ...extra } })).body.data;
  const sendUrl = `/api/admin/guests/send?weddingId=${weddingId}`;

  // 1. Without a running worker, WhatsApp is off and says why; nothing is queued.
  const idle = (await api(sendUrl)).body.data;
  assert.equal(idle.whatsAppEnabled, false);
  assert.equal(idle.whatsAppQueued, true);
  assert.match(idle.whatsAppNote, /switched off/);
  const nina = await addGuest("Nina", { phone: "+94771112222" });
  assert.equal((await api(sendUrl, { method: "POST", data: { ids: [nina.guest.id], channels: ["whatsapp"] } })).status, 409, "Queued with no worker running.");
  assert.equal(await raw.collection("whatsapp_jobs").countDocuments({}), 0);

  // 2. The worker comes up and the number is linked.
  const limits = { dailyCap: 100, avgGapS: 60, restEvery: 15, restAvgS: 450, sendFrom: 8, sendUntil: 21, timeZone: "Asia/Colombo" };
  const session = (fields) => raw.collection("whatsapp_session").updateOne({ _id: "primary" }, { $set: { heartbeatAt: new Date(), limits, ...fields } }, { upsert: true });
  await session({ state: "ready", number: "94770000000" });
  const ready = (await api(sendUrl)).body.data;
  assert.equal(ready.whatsAppEnabled, true);
  assert.equal(ready.whatsAppReminderEnabled, true, "Reminders need no template with the linked number.");
  assert.equal(ready.queue.queued, 0);

  // 3. Sending only queues. The old link keeps working until the message is really delivered.
  const oldToken = tokenOf(nina.invitationUrl);
  assert.equal((await api(`/api/invitations/${oldToken}`, { auth: "" })).status, 200);
  const queued = (await api(sendUrl, { method: "POST", data: { ids: [nina.guest.id], channels: ["whatsapp"] } })).body.data;
  assert.equal(queued.results[0].whatsapp, "queued");
  const job = await raw.collection("whatsapp_jobs").findOne({ guestId: nina.guest.id });
  assert.equal(job.status, "queued");
  assert.equal(job.to, "94771112222");
  const newToken = tokenOf(job.text);
  assert.ok(newToken && newToken !== oldToken, "The queued message carries a new link.");
  assert.match(job.text, /Hello Nina/);
  assert.match(job.text, /wedding of Alex & Olivia/);
  assert.ok(job.newTokenHash, "The link swap is left to the worker.");
  assert.equal((await api(`/api/invitations/${oldToken}`, { auth: "" })).status, 200, "The old link stopped working before delivery.");
  assert.equal((await api(`/api/invitations/${newToken}`, { auth: "" })).status, 404, "The new link works before delivery.");
  const listed = (await api(`/api/admin/guests?weddingId=${weddingId}`)).body.data.guests.find((guest) => guest.id === nina.guest.id);
  assert.equal(listed.whatsAppStatus, "queued");
  assert.equal((await api(`${sendUrl}&queue=1`)).body.data.queue.queued, 1, "The cheap queue check works.");

  // 4. The same guest cannot be queued twice.
  const again = (await api(sendUrl, { method: "POST", data: { ids: [nina.guest.id], channels: ["whatsapp"] } })).body.data;
  assert.match(again.results[0].skipped, /Already waiting/);
  assert.equal(await raw.collection("whatsapp_jobs").countDocuments({ guestId: nina.guest.id }), 1);

  // 5. The worker sends it: status flips, the new link works and the old one stops.
  assert.equal((await workerTurn(workerDb)).status, "sent");
  assert.equal(sentMessages.length, 1);
  assert.equal(sentMessages[0].id, "94771112222@c.us");
  assert.equal(tokenOf(sentMessages[0].text), newToken);
  assert.equal((await api(`/api/invitations/${newToken}`, { auth: "" })).status, 200);
  assert.equal((await api(`/api/invitations/${oldToken}`, { auth: "" })).status, 404);
  const afterSend = (await api(`/api/admin/guests?weddingId=${weddingId}`)).body.data.guests.find((guest) => guest.id === nina.guest.id);
  assert.equal(afterSend.whatsAppStatus, "sent");
  assert.equal((await raw.collection("whatsapp_jobs").findOne({ guestId: nina.guest.id })).text, "", "The private link is not kept in the queue.");

  // 6. Reminders: only guests who have not replied, using the reminder wording.
  const reminderBody = { ids: [nina.guest.id], channels: ["whatsapp"], kind: "reminder" };
  const reminded = (await api(sendUrl, { method: "POST", data: reminderBody })).body.data;
  assert.equal(reminded.results[0].whatsapp, "queued");
  const reminderJob = await raw.collection("whatsapp_jobs").findOne({ guestId: nina.guest.id, status: "queued" });
  assert.match(reminderJob.text, /not heard from you yet/);
  assert.equal((await workerTurn(workerDb)).status, "sent");
  const afterReminder = await raw.collection("guests").findOne({ _id: new ObjectId(nina.guest.id) });
  assert.equal(afterReminder.reminderCount, 1);
  assert.ok(afterReminder.reminderSentAt);

  // 7. The admin's default wording applies to every site; bad wording is refused.
  const bad = await api("/api/admin/whatsapp/templates", { method: "PUT", data: { wording: { en: { invitation: "Hello with no link at all" } } } });
  assert.equal(bad.status, 400);
  assert.match(bad.body.error, /\{link\}/);
  assert.equal((await api("/api/admin/whatsapp/templates", { method: "PUT", data: { wording: { en: { invitation: "Admin wording for {guest}: {link}" } } } })).status, 200);
  const sam = await addGuest("Sam", { phone: "+94772223333" });
  await api(sendUrl, { method: "POST", data: { ids: [sam.guest.id], channels: ["whatsapp"] } });
  assert.match((await raw.collection("whatsapp_jobs").findOne({ guestId: sam.guest.id })).text, /^Admin wording for Sam: https?:\/\//);
  assert.equal((await workerTurn(workerDb)).status, "sent");

  // 8. A couple's own wording wins, and is theirs alone.
  const makeCouple = async (groom, bride) => {
    const created = (await api("/api/admin/weddings", { method: "POST", data: { groomName: groom, brideName: bride, templateId: "classic-gold" } })).body.data.wedding.id;
    const link = (await api(`/api/admin/weddings/${created}/couple-link`, { method: "POST" })).body.data.url.split("/").pop();
    return { id: created, api: `/api/couple/${link}` };
  };
  const coupleA = await makeCouple("Aaron", "Alice");
  const coupleB = await makeCouple("Bruno", "Bella");
  const mine = await api(`${coupleA.api}/whatsapp/message`, { auth: "" });
  assert.equal(mine.status, 200);
  assert.match(mine.body.data.inherited.invitation, /Admin wording for \{guest\}/);
  assert.equal((await api(`${coupleA.api}/whatsapp/message`, { method: "PUT", data: { invitation: "no link here sorry" }, auth: "" })).status, 400);
  assert.equal((await api(`${coupleA.api}/whatsapp/message`, { method: "PUT", data: { invitation: "From {couple} to {guest}: {link}" }, auth: "" })).status, 200);
  const guestA = (await api(`${coupleA.api}`, { method: "POST", data: { guestType: "individual", primaryGuestName: "Alpha", phone: "+94773334444" }, auth: "" })).body.data;
  const guestB = (await api(`${coupleB.api}`, { method: "POST", data: { guestType: "individual", primaryGuestName: "Bravo", phone: "+94775556666" }, auth: "" })).body.data;
  const sentA = (await api(`${coupleA.api}/send`, { method: "POST", data: { ids: [guestA.guest.id], channels: ["whatsapp"] }, auth: "" })).body.data;
  assert.equal(sentA.results[0].whatsapp, "queued");
  assert.match((await raw.collection("whatsapp_jobs").findOne({ guestId: guestA.guest.id })).text, /^From Aaron & Alice to Alpha: /);
  assert.equal((await api(`${coupleB.api}/whatsapp/message`, { auth: "" })).body.data.invitation, "", "Couple A's wording leaked to couple B.");

  // 9. Tenant isolation: couple A cannot queue, see or message couple B's guests.
  const cross = (await api(`${coupleA.api}/send`, { method: "POST", data: { ids: [guestB.guest.id], channels: ["whatsapp"] }, auth: "" })).body.data;
  assert.equal(cross.results.length, 0, "Couple A queued couple B's guest.");
  assert.equal((await api(`${coupleA.api}/whatsapp`, { method: "POST", data: { link: guestB.invitationUrl }, auth: "" })).status, 404);
  assert.equal(await raw.collection("whatsapp_jobs").countDocuments({ guestId: guestB.guest.id }), 0);
  const queueA = (await api(`${coupleA.api}/send?queue=1`, { auth: "" })).body.data.queue;
  assert.equal(queueA.queued, 1, "A couple sees only their own queued messages.");
  assert.equal(queueA.queuedAll, undefined, "A couple saw the whole queue.");
  assert.equal(queueA.number, undefined, "A couple saw the sender's number.");

  // 10. A single link sent by hand from the guest list is queued too.
  const single = (await api(`${coupleB.api}/whatsapp`, { method: "POST", data: { link: guestB.invitationUrl }, auth: "" }));
  assert.equal(single.status, 200);
  assert.equal(single.body.data.queued, true);

  // 11. The admin page: the QR code is only for the signed-in admin, only while fresh, and never cached.
  assert.equal((await api("/api/admin/whatsapp", { auth: "" })).status, 401);
  assert.equal((await api("/api/admin/whatsapp/templates", { auth: "" })).status, 401);
  assert.equal((await api("/api/admin/whatsapp", { method: "POST", data: { action: "pause" }, auth: "" })).status, 401);
  await session({ state: "qr", qr: "2@fake-qr-secret-string", qrAt: new Date() });
  const withQr = await call("/api/admin/whatsapp");
  assert.match(withQr.headers.get("cache-control"), /no-store/);
  const shown = (await withQr.json()).data;
  assert.match(shown.qr, /^data:image\/png;base64,/);
  assert.ok(!JSON.stringify(shown).includes("fake-qr-secret-string"), "The raw QR secret was sent to the browser.");
  assert.equal((await api(sendUrl)).body.data.whatsAppEnabled, false, "Sending is off while the number is not linked.");
  await session({ state: "qr", qr: "2@fake-qr-secret-string", qrAt: new Date(Date.now() - 5 * 60_000) });
  assert.equal((await api("/api/admin/whatsapp")).body.data.qr, null, "A stale QR code was shown.");
  await session({ state: "ready", number: "94770000000" });
  await raw.collection("whatsapp_session").updateOne({ _id: "primary" }, { $unset: { qr: 1, qrAt: 1 } });
  const connected = (await api("/api/admin/whatsapp")).body.data;
  assert.equal(connected.connected, true);
  assert.equal(connected.number, "94770000000");
  assert.equal(connected.qr, null);

  // 12. Pause and logout are requests the worker acts on; a bad one is refused.
  assert.equal((await api("/api/admin/whatsapp", { method: "POST", data: { action: "explode" } })).status, 400);
  assert.equal((await api("/api/admin/whatsapp", { method: "POST", data: { action: "pause" } })).status, 200);
  assert.equal((await raw.collection("whatsapp_session").findOne({ _id: "primary" })).command, "pause");
  await raw.collection("whatsapp_session").updateOne({ _id: "primary" }, { $set: { heartbeatAt: new Date(Date.now() - 5 * 60_000) }, $unset: { command: 1 } });
  assert.equal((await api("/api/admin/whatsapp", { method: "POST", data: { action: "logout" } })).status, 409, "A command was accepted with no worker running.");
  assert.equal((await api(sendUrl)).body.data.whatsAppEnabled, false, "A stopped worker still looked available.");

  // 13. No secret reaches the browser.
  const everything = (await Promise.all(["/api/admin/whatsapp", "/api/admin/whatsapp/templates", sendUrl, `/api/admin/guests?weddingId=${weddingId}`].map(async (path) => (await call(path)).text()))).join("\n");
  assert.doesNotMatch(everything, /invitationTokenHash|newTokenHash|SESSION_SECRET|MONGODB_URI/);
  assert.doesNotMatch(output, /Error:|Unhandled/i, "The app logged an error.");

  await worker.close();
  console.log("WhatsApp (linked number) integration checks passed: queueing, deferred link swap, one at a time, reminders, wording, couple isolation, QR and commands.");
} catch (error) {
  if (output) console.error(output.slice(-4000));
  throw error;
} finally {
  if (server && server.exitCode === null) {
    server.kill("SIGTERM");
    await new Promise((resolve) => server.once("exit", resolve));
  }
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase().catch(() => undefined);
  await mongoose.disconnect().catch(() => undefined);
}
