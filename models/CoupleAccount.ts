import { model, models, Schema } from "mongoose";

/**
 * A Wedding Couple or Event Organizer who signed up on the site. Owns its invitation sites through
 * Wedding.coupleId; weddingId only points at the current one. Organizers may have no groom/bride
 * names until they choose a wedding template.
 */
const coupleAccountSchema = new Schema(
  {
    _id: { type: String, required: true },
    groomName: { type: String, trim: true, maxlength: 100, default: "" },
    brideName: { type: String, trim: true, maxlength: 100, default: "" },
    organizerName: { type: String, trim: true, maxlength: 100, default: "" },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
    phone: { type: String, trim: true, maxlength: 40, default: "" },
    weddingId: { type: String, index: true, sparse: true },
    status: { type: String, enum: ["active", "blocked"], default: "active" },
  },
  { timestamps: true, versionKey: false },
);

const CoupleAccount = models.CoupleAccount || model("CoupleAccount", coupleAccountSchema);
export default CoupleAccount;
