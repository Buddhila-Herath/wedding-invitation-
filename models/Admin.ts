import { model, models, Schema, type InferSchemaType } from "mongoose";

const adminSchema = new Schema(
  {
    _id: { type: String, default: "primary" },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    password: {
      type: String,
      required: true,
      select: false,
      match: /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/,
    },
    // Two-step sign-in. Secrets and codes are never returned by ordinary queries.
    totpEnabled: { type: Boolean, default: false },
    totpSecret: { type: String, select: false },
    totpPendingSecret: { type: String, select: false },
    totpLastStep: { type: Number, default: 0, select: false },
    recoveryCodeHashes: { type: [String], default: [], select: false },
  },
  { timestamps: true, versionKey: false },
);

export type AdminDocument = InferSchemaType<typeof adminSchema>;
const Admin = models.Admin || model("Admin", adminSchema);
export default Admin;
