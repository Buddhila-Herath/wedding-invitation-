import { model, models, Schema } from "mongoose";

export type WhatsAppJobStatus = "queued" | "sending" | "sent" | "failed";

/**
 * One WhatsApp message waiting to be sent by the worker (whatsapp-worker/). The worker reads this
 * collection directly, so the field names here are the contract with whatsapp-worker/queue.mjs.
 *
 * `text` holds the finished message, which contains the guest's private link. The worker blanks it
 * as soon as the job is sent or failed, and old jobs are removed after a week.
 */
const whatsAppJobSchema = new Schema(
  {
    weddingId: { type: String, required: true, index: true },
    guestId: { type: String, required: true },
    // Digits only, country code first (no "+").
    to: { type: String, required: true, maxlength: 20 },
    // The number as typed on the guest, so a status can be matched to the guest's current phone.
    phone: { type: String, required: true, maxlength: 40 },
    text: { type: String, default: "", maxlength: 2000 },
    kind: { type: String, enum: ["invitation", "reminder"], required: true },
    // Set when sending this message should replace the guest's link (WhatsApp-only sends). The worker
    // applies it only after the message went out, so the old link keeps working until then.
    newTokenHash: { type: String, match: /^[a-f0-9]{64}$/ },
    status: { type: String, enum: ["queued", "sending", "sent", "failed"], default: "queued", required: true },
    error: { type: String, maxlength: 300 },
    createdAt: { type: Date, default: Date.now, required: true },
    startedAt: { type: Date },
    finishedAt: { type: Date },
  },
  { versionKey: false },
);
whatsAppJobSchema.index({ status: 1, createdAt: 1 });
whatsAppJobSchema.index({ weddingId: 1, status: 1 });
whatsAppJobSchema.index({ finishedAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

const WhatsAppJob = models.WhatsAppJob || model("WhatsAppJob", whatsAppJobSchema, "whatsapp_jobs");
export default WhatsAppJob;
