import { model, models, Schema } from "mongoose";

/** A payment receipt file. Kept apart from public images: only its owner and the admin can read it. */
const receiptSchema = new Schema(
  {
    _id: { type: String, required: true },
    coupleId: { type: String, required: true, index: true },
    data: { type: Buffer, required: true },
    contentType: { type: String, enum: ["image/jpeg", "image/png", "image/webp", "application/pdf"], required: true },
  },
  { timestamps: true, versionKey: false },
);

const Receipt = models.Receipt || model("Receipt", receiptSchema);
export default Receipt;
