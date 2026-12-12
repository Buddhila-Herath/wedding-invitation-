import { model, models, Schema } from "mongoose";

/** The bank details couples pay into. One record, id "primary". */
const paymentSettingsSchema = new Schema(
  {
    _id: { type: String, default: "primary" },
    accountName: { type: String, trim: true, maxlength: 120, default: "" },
    bankName: { type: String, trim: true, maxlength: 120, default: "" },
    accountNumber: { type: String, trim: true, maxlength: 40, default: "" },
    branch: { type: String, trim: true, maxlength: 120, default: "" },
    instructions: { type: String, trim: true, maxlength: 1000, default: "" },
    currency: { type: String, trim: true, maxlength: 8, default: "LKR" },
  },
  { timestamps: true, versionKey: false },
);

const PaymentSettings = models.PaymentSettings || model("PaymentSettings", paymentSettingsSchema);
export default PaymentSettings;
