import { model, models, Schema } from "mongoose";

/** A couple who signed up on the site. Owns at most one wedding. */
const coupleAccountSchema = new Schema(
  {
    _id: { type: String, required: true },
    groomName: { type: String, required: true, trim: true, maxlength: 100 },
    brideName: { type: String, required: true, trim: true, maxlength: 100 },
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
