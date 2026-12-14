import { model, models, Schema } from "mongoose";
import { REQUEST_KINDS, REQUEST_STATUSES } from "@/lib/wedding/requests";

/** An organizer asking the admin for a template or a finished website for their own kind of event. */
const customRequestSchema = new Schema(
  {
    _id: { type: String, required: true },
    coupleId: { type: String, required: true, index: true },
    kind: { type: String, enum: REQUEST_KINDS, required: true },
    status: { type: String, enum: REQUEST_STATUSES, default: "pending", index: true },
    eventName: { type: String, required: true, maxlength: 150 },
    eventType: { type: String, required: true, maxlength: 60 },
    description: { type: String, required: true, maxlength: 2000 },
    features: { type: String, default: "", maxlength: 1000 },
    style: { type: String, default: "", maxlength: 500 },
    colours: { type: String, default: "", maxlength: 200 },
    links: { type: [String], default: [] },
    extra: { type: String, default: "", maxlength: 2000 },
    // Private files (the same store as payment receipts), never the public photo store.
    files: { type: [String], default: [] },
    messages: { type: [{ _id: false, from: { type: String, enum: ["admin", "user"] }, text: String, at: Date }], default: [] },
    adminNote: { type: String, default: "", maxlength: 1000 },
    quotedPrice: { type: Number, min: 1 },
    templateId: { type: String },
    weddingId: { type: String },
  },
  { timestamps: true, versionKey: false },
);
customRequestSchema.index({ status: 1, createdAt: -1 });

const CustomRequest = models.CustomRequest || model("CustomRequest", customRequestSchema);
export default CustomRequest;
