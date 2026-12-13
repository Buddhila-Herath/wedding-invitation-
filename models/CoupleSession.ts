import { model, models, Schema } from "mongoose";

/** One signed-in couple browser. Deleting the record signs that browser out at once. */
const coupleSessionSchema = new Schema(
  {
    _id: { type: String, required: true },
    coupleId: { type: String, required: true, index: true },
    // Only hashes are stored, so a database leak cannot be used to sign in.
    refreshHash: { type: String, required: true, index: true },
    previousRefreshHash: { type: String },
    rotatedAt: { type: Date },
    idleExpiresAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false },
);
coupleSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const CoupleSession = models.CoupleSession || model("CoupleSession", coupleSessionSchema);
export default CoupleSession;
