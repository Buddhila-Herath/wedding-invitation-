import { model, models, Schema } from "mongoose";

/** A code waiting to be typed back, proving a new email address is real. Only hashes are stored. */
const signupCodeSchema = new Schema(
  {
    _id: { type: String, required: true },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);
signupCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const SignupCode = models.SignupCode || model("SignupCode", signupCodeSchema);
export default SignupCode;
