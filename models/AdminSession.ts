import { model, models, Schema } from "mongoose";

/** One signed-in browser. Deleting the record signs that browser out at once. */
const adminSessionSchema = new Schema(
  {
    _id: { type: String, required: true },
    adminId: { type: String, required: true, index: true },
    // Only hashes are stored, so a database leak cannot be used to sign in.
    refreshHash: { type: String, required: true, index: true },
    previousRefreshHash: { type: String },
    rotatedAt: { type: Date },
    idleExpiresAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false },
);
adminSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const AdminSession = models.AdminSession || model("AdminSession", adminSessionSchema);
export default AdminSession;
