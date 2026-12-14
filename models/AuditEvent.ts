import { model, models, Schema } from "mongoose";

/** An append-only record of who did what. Never holds passwords, tokens or message contents. */
const auditEventSchema = new Schema(
  {
    at: { type: Date, default: Date.now, required: true },
    // "admin:<id>", "couple:<weddingId>" or "email:<hash>" before anyone has signed in.
    actor: { type: String, required: true, maxlength: 120 },
    action: { type: String, required: true, maxlength: 60, index: true },
    outcome: { type: String, enum: ["success", "failure", "blocked"], required: true },
    weddingId: { type: String, maxlength: 80 },
    ip: { type: String, maxlength: 64 },
    detail: { type: String, maxlength: 200 },
  },
  { versionKey: false },
);
auditEventSchema.index({ at: -1 });
auditEventSchema.index({ action: 1, at: -1 });
// Kept for 180 days, then removed automatically.
auditEventSchema.index({ at: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

const AuditEvent = models.AuditEvent || model("AuditEvent", auditEventSchema);
export default AuditEvent;
