import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test, { after, before, beforeEach } from "node:test";
import { MongoClient, ObjectId } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { loadSettings } from "../../whatsapp-worker/pacing.mjs";
import { processNext, recoverInterrupted } from "../../whatsapp-worker/queue.mjs";

// A real mongod, so claiming, sorting and updates behave like production. In CI that is the MongoDB service the job already
// runs (MONGODB_URI, a throwaway database of our own that is dropped afterwards); elsewhere an in-memory one (same 7.0 build the project pins).
let server;
let mongo;
let db;
const settings = loadSettings({ WHATSAPP_DAILY_CAP: "3" });
// 11:30 in Colombo, inside the 08:00-21:00 sending window.
const NOON = new Date("2026-12-19T06:00:00Z");
const clock = (date = NOON) => ({ now: () => new Date(date), rand: () => 0, sleep: async () => undefined });

before(async () => {
  const external = process.env.MONGODB_URI;
  if (!external) server = await MongoMemoryServer.create({ binary: { version: "7.0.24" } });
  mongo = new MongoClient(external ?? server.getUri());
  await mongo.connect();
  db = mongo.db(`queue_test_${randomBytes(6).toString("hex")}`);
});
after(async () => {
  await db?.dropDatabase().catch(() => undefined);
  await mongo?.close();
  await server?.stop();
});
beforeEach(async () => {
  for (const name of ["whatsapp_jobs", "whatsapp_session", "guests"]) await db.collection(name).deleteMany({});
  await db.collection("whatsapp_session").insertOne({ _id: "primary", state: "ready" });
});

/** A WhatsApp client that records what it was asked to send. */
function fakeClient({ registered = true, failWith = null } = {}) {
  const sent = [];
  const typing = [];
  return {
    sent,
    typing,
    async getNumberId(number) { return registered ? { _serialized: `${number}@c.us` } : null; },
    async getChatById(id) { return { sendStateTyping: async () => { typing.push(id); }, clearState: async () => undefined }; },
    async sendMessage(id, text) {
      if (failWith) throw new Error(failWith);
      sent.push({ id, text });
      return { id };
    },
  };
}

async function addGuest(fields = {}) {
  const { insertedId } = await db.collection("guests").insertOne({ phone: "+94771234567", invitationStatus: "active", invitationTokenHash: "old".padEnd(64, "0"), reminderCount: 0, whatsAppQueuedTo: "+94771234567", ...fields });
  return insertedId;
}
async function addJob(guestId, fields = {}) {
  const { insertedId } = await db.collection("whatsapp_jobs").insertOne({ weddingId: "w1", guestId: String(guestId), to: "94771234567", phone: "+94771234567", text: "Hello, here is https://x.test/invite/NEW", kind: "invitation", status: "queued", createdAt: new Date(NOON.getTime() - 1000), ...fields });
  return insertedId;
}
const job = (id) => db.collection("whatsapp_jobs").findOne({ _id: id });
const guest = (id) => db.collection("guests").findOne({ _id: id });
const session = () => db.collection("whatsapp_session").findOne({ _id: "primary" });

test("sends one message, records it, blanks the stored text and then makes the next one wait", async () => {
  const client = fakeClient();
  const guestId = await addGuest();
  const first = await addJob(guestId);
  const secondGuest = await addGuest({ phone: "+94770000001", whatsAppQueuedTo: "+94770000001" });
  const second = await addJob(secondGuest, { to: "94770000001", phone: "+94770000001", createdAt: new Date(NOON.getTime() - 500) });

  assert.equal((await processNext({ client, db, settings, ...clock() })).status, "sent");
  assert.deepEqual(client.sent, [{ id: "94771234567@c.us", text: "Hello, here is https://x.test/invite/NEW" }]);
  assert.deepEqual(client.typing, ["94771234567@c.us"], "shows typing before the message");

  const done = await job(first);
  assert.equal(done.status, "sent");
  assert.equal(done.text, "", "the private link is not kept once sent");
  assert.ok(done.finishedAt);
  const sentGuest = await guest(guestId);
  assert.equal(sentGuest.whatsAppSentTo, "+94771234567");
  assert.equal(sentGuest.whatsAppQueuedTo, undefined);
  assert.equal(sentGuest.whatsAppFailedTo, undefined);
  assert.equal(sentGuest.invitationTokenHash, "old".padEnd(64, "0"), "no new link was asked for, so the old one is kept");
  assert.equal((await job(second)).status, "queued", "only one message per turn");

  // Immediately after, the next turn must wait out the gap: never two messages back to back.
  assert.equal((await processNext({ client, db, settings, ...clock() })).status, "waiting");
  assert.equal(client.sent.length, 1);
  const state = await session();
  assert.equal(state.sentToday, 1);
  assert.equal(state.nextSendAt.getTime() - NOON.getTime(), settings.minDelayS * 1000);

  // Once the gap has passed, the next one goes out.
  const later = new Date(NOON.getTime() + settings.minDelayS * 1000 + 1);
  assert.equal((await processNext({ client, db, settings, ...clock(later) })).status, "sent");
  assert.equal(client.sent.length, 2);
});

test("the guest's link is replaced only once the message is really out", async () => {
  const guestId = await addGuest();
  const newHash = "b".repeat(64);
  const id = await addJob(guestId, { newTokenHash: newHash, kind: "reminder" });

  // The send fails: the old link must keep working.
  await processNext({ client: fakeClient({ failWith: "boom" }), db, settings, ...clock() });
  assert.equal((await job(id)).status, "failed");
  assert.equal((await guest(guestId)).invitationTokenHash, "old".padEnd(64, "0"));
  assert.equal((await guest(guestId)).whatsAppFailedTo, "+94771234567");

  // A fresh job that succeeds swaps the link and records the reminder once.
  const again = await addJob(guestId, { newTokenHash: newHash, kind: "reminder" });
  await db.collection("whatsapp_session").updateOne({ _id: "primary" }, { $unset: { nextSendAt: 1 } });
  await processNext({ client: fakeClient(), db, settings, ...clock() });
  assert.equal((await job(again)).status, "sent");
  const after = await guest(guestId);
  assert.equal(after.invitationTokenHash, newHash);
  assert.equal(after.reminderCount, 1);
  assert.ok(after.reminderSentAt);
  assert.equal(after.whatsAppSentTo, "+94771234567");
  assert.equal(after.whatsAppFailedTo, undefined);
});

test("a number that is not on WhatsApp is failed without sending, and does not count as a sending problem", async () => {
  const client = fakeClient({ registered: false });
  const guestId = await addGuest();
  const id = await addJob(guestId);
  const result = await processNext({ client, db, settings, ...clock() });
  assert.deepEqual([result.status, result.reason], ["failed", "not-on-whatsapp"]);
  assert.equal(client.sent.length, 0);
  assert.equal((await job(id)).error, "This number is not on WhatsApp.");
  assert.equal((await guest(guestId)).whatsAppFailedTo, "+94771234567");
  assert.equal((await session()).failures ?? 0, 0);
  assert.equal((await session()).state, "ready");
});

test("three failed sends in a row pause everything until the admin resumes", async () => {
  const client = fakeClient({ failWith: "Session closed" });
  for (let index = 0; index < 4; index += 1) await addJob(await addGuest());
  let time = NOON.getTime();
  for (let turn = 0; turn < 3; turn += 1) {
    const result = await processNext({ client, db, settings, ...clock(new Date(time)) });
    assert.equal(result.status, "failed");
    time += 5 * 60_000;
  }
  const state = await session();
  assert.equal(state.state, "paused");
  assert.match(state.pausedReason, /3 failed sends in a row: Session closed/);
  // Paused: the fourth message is left alone.
  assert.equal((await processNext({ client, db, settings, ...clock(new Date(time)) })).status, "not-ready");
  assert.equal(await db.collection("whatsapp_jobs").countDocuments({ status: "queued" }), 1);
});

test("nothing is sent outside the sending hours or after the daily cap", async () => {
  const client = fakeClient();
  await addJob(await addGuest());
  // 02:00 in Colombo.
  assert.equal((await processNext({ client, db, settings, ...clock(new Date("2026-12-18T20:30:00Z")) })).status, "outside-hours");
  assert.equal(client.sent.length, 0);

  await db.collection("whatsapp_session").updateOne({ _id: "primary" }, { $set: { sentDay: "2026-12-19", sentToday: settings.dailyCap } });
  assert.equal((await processNext({ client, db, settings, ...clock() })).status, "cap");
  assert.equal(client.sent.length, 0);

  // The next day the counter starts again.
  const tomorrow = new Date(NOON.getTime() + 24 * 60 * 60_000);
  assert.equal((await processNext({ client, db, settings, ...clock(tomorrow) })).status, "sent");
});

test("a removed or renumbered guest is not messaged", async () => {
  const client = fakeClient();
  const revoked = await addGuest({ invitationStatus: "revoked" });
  const revokedJob = await addJob(revoked);
  const moved = await addGuest({ phone: "+94779999999" });
  const movedJob = await addJob(moved);
  const gone = await addJob(new ObjectId());

  for (const expected of ["revoked", "number-changed", "revoked"]) {
    await db.collection("whatsapp_session").updateOne({ _id: "primary" }, { $unset: { nextSendAt: 1 } });
    assert.equal((await processNext({ client, db, settings, ...clock() })).reason, expected);
  }
  assert.equal(client.sent.length, 0);
  for (const id of [revokedJob, movedJob, gone]) {
    const done = await job(id);
    assert.equal(done.status, "failed");
    assert.equal(done.text, "");
  }
});

test("a worker that is not linked sends nothing, and an empty queue is idle", async () => {
  const client = fakeClient();
  await addJob(await addGuest());
  for (const state of ["qr", "connecting", "disconnected", "paused"]) {
    await db.collection("whatsapp_session").updateOne({ _id: "primary" }, { $set: { state } });
    assert.equal((await processNext({ client, db, settings, ...clock() })).status, "not-ready", state);
  }
  assert.equal(client.sent.length, 0);
  await db.collection("whatsapp_session").updateOne({ _id: "primary" }, { $set: { state: "ready" } });
  await db.collection("whatsapp_jobs").deleteMany({});
  assert.equal((await processNext({ client, db, settings, ...clock() })).status, "idle");
});

test("messages that were mid-send when the worker stopped are failed, never resent", async () => {
  const guestId = await addGuest();
  const stuck = await addJob(guestId, { status: "sending" });
  const waiting = await addJob(await addGuest({ phone: "+94770000002" }), { phone: "+94770000002", to: "94770000002" });
  assert.equal(await recoverInterrupted(db), 1);
  assert.equal((await job(stuck)).status, "failed");
  assert.match((await job(stuck)).error, /Check WhatsApp before sending again/);
  assert.equal((await guest(guestId)).whatsAppFailedTo, "+94771234567");
  assert.equal((await job(waiting)).status, "queued");
});
