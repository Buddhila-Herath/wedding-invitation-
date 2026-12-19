import { model, models, Schema } from "mongoose";

export type WhatsAppState = "disconnected" | "qr" | "connecting" | "ready" | "paused";
export type WhatsAppCommand = "logout" | "pause" | "resume";

/**
 * The state of the one linked WhatsApp number. Written by the worker (whatsapp-worker/), read by the
 * admin page and by the send routes; the admin page only ever writes `command`.
 * The field names are the contract with whatsapp-worker/worker.mjs.
 */
const whatsAppSessionSchema = new Schema(
  {
    _id: { type: String, default: "primary" },
    state: { type: String, enum: ["disconnected", "qr", "connecting", "ready", "paused"], default: "disconnected" },
    // A login secret while it is shown: the worker removes it after about a minute and once linked.
    qr: { type: String, maxlength: 4000 },
    qrAt: { type: Date },
    // The linked number's digits, e.g. 94771234567.
    number: { type: String, maxlength: 20 },
    pausedReason: { type: String, maxlength: 300 },
    // Updated every few seconds while the worker is running; an old value means the worker is off.
    heartbeatAt: { type: Date },
    // Messages sent today (Asia/Colombo day) by this number, for the daily cap.
    sentDay: { type: String, maxlength: 10 },
    sentToday: { type: Number, min: 0, default: 0 },
    // When the next queued message may go out (the random gap between messages).
    nextSendAt: { type: Date },
    lastSentAt: { type: Date },
    // Messages sent since the last longer rest, and failed sends in a row (3 in a row pauses sending).
    sinceRest: { type: Number, min: 0, default: 0 },
    failures: { type: Number, min: 0, default: 0 },
    // The worker's own pacing rules (see whatsapp-worker/pacing.mjs publishedLimits), for the admin page and ETAs.
    limits: { type: Schema.Types.Mixed },
    // Asked for by the admin; the worker does it, then clears it.
    command: { type: String, enum: ["logout", "pause", "resume"] },
  },
  { versionKey: false },
);

const WhatsAppSession = models.WhatsAppSession || model("WhatsAppSession", whatsAppSessionSchema, "whatsapp_session");
export default WhatsAppSession;
