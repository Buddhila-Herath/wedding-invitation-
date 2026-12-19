// Takes ONE waiting message from the queue and sends it, when the pacing rules allow.
// `client` is a whatsapp-web.js Client in the worker and a small fake in tests, so none of this needs WhatsApp to be tested.
//
// Collections (written by the web app, see models/WhatsAppJob.ts and models/WhatsAppSession.ts):
//   whatsapp_jobs     { weddingId, guestId, to, phone, text, kind, newTokenHash?, status, error?, createdAt, startedAt?, finishedAt? }
//   whatsapp_session  { _id: "primary", state, nextSendAt, sentDay, sentToday, sinceRest, failures, ... }
//   guests            the guest the message belongs to; its WhatsApp status is updated here.
import { ObjectId } from "mongodb";
import { between, localDay, lookupGap, nextGap, withinSendWindow } from "./pacing.mjs";

const SESSION_ID = "primary";
const SEND_TIMEOUT_MS = 60_000;
const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const cut = (value, length) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, length);

/** After a crash or restart a message may or may not have gone out. It is marked failed, never retried by itself. */
export async function recoverInterrupted(db, now = new Date()) {
  const jobs = db.collection("whatsapp_jobs");
  const stuck = await jobs.find({ status: "sending" }).project({ guestId: 1, phone: 1 }).toArray();
  if (!stuck.length) return 0;
  await jobs.updateMany({ _id: { $in: stuck.map((job) => job._id) } }, { $set: { status: "failed", text: "", finishedAt: now, error: "Interrupted before it was confirmed. Check WhatsApp before sending again." } });
  for (const job of stuck) {
    await db.collection("guests").updateOne({ _id: toObjectId(job.guestId) }, { $set: { whatsAppFailedTo: job.phone }, $unset: { whatsAppQueuedTo: 1 } });
  }
  return stuck.length;
}

function toObjectId(value) {
  try {
    return new ObjectId(String(value));
  } catch {
    return null;
  }
}

/**
 * Returns what happened: { status } where status is
 * "not-ready" | "waiting" | "outside-hours" | "cap" | "idle" | "sent" | "failed".
 */
export async function processNext({ client, db, settings, now = () => new Date(), rand = Math.random, sleep = defaultSleep }) {
  const sessions = db.collection("whatsapp_session");
  const jobs = db.collection("whatsapp_jobs");
  const guests = db.collection("guests");
  const at = now();

  const session = (await sessions.findOne({ _id: SESSION_ID })) ?? {};
  if (session.state !== "ready") return { status: "not-ready" };
  if (session.nextSendAt && new Date(session.nextSendAt) > at) return { status: "waiting" };
  if (!withinSendWindow(at, settings)) return { status: "outside-hours" };
  const day = localDay(at, settings.timeZone);
  const sentToday = session.sentDay === day ? Number(session.sentToday) || 0 : 0;
  if (sentToday >= settings.dailyCap) return { status: "cap" };

  // One at a time: this worker is the only thing that moves a job out of "queued".
  const job = await jobs.findOneAndUpdate({ status: "queued" }, { $set: { status: "sending", startedAt: at } }, { sort: { createdAt: 1 }, returnDocument: "after" });
  if (!job) return { status: "idle" };

  const finish = async (fields, guestUpdate, sessionUpdate) => {
    await jobs.updateOne({ _id: job._id }, { $set: { ...fields, text: "", finishedAt: now() } });
    const id = toObjectId(job.guestId);
    if (id && guestUpdate) await guests.updateOne({ _id: id }, guestUpdate);
    if (sessionUpdate) await sessions.updateOne({ _id: SESSION_ID }, sessionUpdate, { upsert: true });
  };
  const failedGuest = () => ({ $set: { whatsAppFailedTo: job.phone }, $unset: { whatsAppQueuedTo: 1 } });

  // The guest may have been removed, turned off or given a new number while the message was waiting.
  const guest = toObjectId(job.guestId) ? await guests.findOne({ _id: toObjectId(job.guestId) }, { projection: { phone: 1, invitationStatus: 1 } }) : null;
  if (!guest || guest.invitationStatus !== "active") {
    await finish({ status: "failed", error: "The invitation was removed or turned off, so nothing was sent." }, guest ? failedGuest() : null);
    return { status: "failed", reason: "revoked" };
  }
  if (cut(guest.phone, 40) !== cut(job.phone, 40)) {
    await finish({ status: "failed", error: "The guest's number changed. Send again to the new number." }, failedGuest());
    return { status: "failed", reason: "number-changed" };
  }

  let error = null;
  let notOnWhatsApp = false;
  try {
    const id = await client.getNumberId(job.to);
    if (!id) {
      notOnWhatsApp = true;
      error = "This number is not on WhatsApp.";
    } else {
      // Look like a person: show "typing…" for a few seconds before the message appears.
      const chat = await client.getChatById(id._serialized).catch(() => null);
      await chat?.sendStateTyping?.().catch(() => undefined);
      await sleep(Math.round(between(settings.typingMinMs, settings.typingMaxMs, rand)));
      let timer;
      const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("WhatsApp did not confirm in time. It may still arrive; check before sending again.")), SEND_TIMEOUT_MS); });
      try {
        await Promise.race([client.sendMessage(id._serialized, job.text), timeout]);
      } finally {
        clearTimeout(timer);
      }
      await chat?.clearState?.().catch(() => undefined);
    }
  } catch (caught) {
    error = cut(caught?.message || caught, 200) || "WhatsApp could not send this message.";
  }

  const finishedAt = now();
  if (!error) {
    const gap = nextGap(settings, Number(session.sinceRest) || 0, rand);
    // The new link replaces the old one only now that the message is really out.
    const swap = job.newTokenHash
      ? { invitationTokenHash: job.newTokenHash, ...(job.kind === "reminder" ? { reminderSentAt: finishedAt } : {}) }
      : {};
    const guestUpdate = {
      $set: { whatsAppSentTo: job.phone, ...swap },
      $unset: { whatsAppFailedTo: 1, whatsAppQueuedTo: 1 },
      ...(job.newTokenHash && job.kind === "reminder" ? { $inc: { reminderCount: 1 } } : {}),
    };
    await finish({ status: "sent" }, guestUpdate, {
      $set: { sentDay: day, sentToday: sentToday + 1, lastSentAt: finishedAt, nextSendAt: new Date(finishedAt.getTime() + gap.ms), sinceRest: gap.rest ? 0 : (Number(session.sinceRest) || 0) + 1, failures: 0 },
    });
    return { status: "sent", rest: gap.rest };
  }

  if (notOnWhatsApp) {
    // Nothing was sent, so this says nothing about the number's health: a short pause and carry on.
    await finish({ status: "failed", error }, failedGuest(), { $set: { nextSendAt: new Date(finishedAt.getTime() + lookupGap(settings, rand)) } });
    return { status: "failed", reason: "not-on-whatsapp" };
  }

  // A real send error. Several in a row mean something is wrong (logged out, blocked, WhatsApp changed), so stop.
  const failures = (Number(session.failures) || 0) + 1;
  const stop = failures >= settings.failureLimit;
  await finish({ status: "failed", error }, failedGuest(), {
    $set: {
      failures,
      nextSendAt: new Date(finishedAt.getTime() + nextGap(settings, Number(session.sinceRest) || 0, rand).ms),
      ...(stop ? { state: "paused", pausedReason: `Stopped after ${failures} failed sends in a row: ${error}` } : {}),
    },
  });
  return { status: "failed", reason: "send-error", paused: stop };
}
