import { model, models, Schema } from "mongoose";

/** A bank-transfer receipt an organizer sent for one template. The admin approves or rejects it. */
const paymentRequestSchema = new Schema(
  {
    _id: { type: String, required: true },
    coupleId: { type: String, required: true, index: true },
    weddingId: { type: String, required: true, index: true },
    templateId: { type: String, required: true },
    templateNameSnapshot: { type: String, required: true, maxlength: 100 },
    // What kind of event was bought, as it was when the receipt came in. Missing on older payments = wedding.
    categorySnapshot: { type: String, maxlength: 40 },
    eventTypeSnapshot: { type: String, maxlength: 40 },
    eventLabelSnapshot: { type: String, maxlength: 60 },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, maxlength: 8 },
    receiptFileId: { type: String, required: true },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
    adminNote: { type: String, trim: true, maxlength: 500, default: "" },
    submittedAt: { type: Date, default: Date.now },
    reviewedAt: { type: Date },
    reviewedBy: { type: String },
  },
  { timestamps: true, versionKey: false },
);
paymentRequestSchema.index({ status: 1, submittedAt: -1 });

const PaymentRequest = models.PaymentRequest || model("PaymentRequest", paymentRequestSchema);
export default PaymentRequest;
