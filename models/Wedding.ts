import { model, models, Schema, type InferSchemaType } from "mongoose";

const weddingSchema = new Schema(
  {
    _id: { type: String, default: "primary" },
    slug: { type: String, trim: true, lowercase: true, unique: true, sparse: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
    showOnHome: { type: Boolean, default: false },
    coupleAccessHash: { type: String, select: false, index: true, sparse: true },
    templateId: { type: String, trim: true, default: "classic-gold" },
    // Set when a signed-up couple owns this wedding. Weddings made by the admin have none.
    coupleId: { type: String, index: true, sparse: true },
    // Missing means "active" (every wedding made before couple accounts existed).
    accessStatus: { type: String, enum: ["draft", "payment_pending", "active", "suspended"] },
    groomName: { type: String, required: true, trim: true, maxlength: 100 },
    brideName: { type: String, required: true, trim: true, maxlength: 100 },
    weddingDate: { type: String, trim: true, default: "", validate: (value: string) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value) },
    weddingTime: { type: String, trim: true, maxlength: 40, default: "" },
    venueName: { type: String, trim: true, maxlength: 150, default: "" },
    venueAddress: { type: String, trim: true, maxlength: 300, default: "" },
    googleMapsUrl: {
      type: String,
      trim: true,
      maxlength: 2048,
      default: "",
      validate: {
        validator: (value: string) => {
          if (!value) return true;
          try {
            const url = new URL(value);
            return url.protocol === "https:" &&
              ["google.com", "www.google.com", "maps.google.com", "maps.google.lk", "www.google.lk", "maps.app.goo.gl"].includes(url.hostname);
          } catch {
            return false;
          }
        },
        message: "Enter a secure Google Maps URL.",
      },
    },
    venueLatitude: { type: Number, min: -90, max: 90, default: null },
    venueLongitude: { type: Number, min: -180, max: 180, default: null },
    dressCode: { type: String, trim: true, maxlength: 150, default: "" },
    weddingDescription: { type: String, trim: true, maxlength: 2000, default: "" },
    content: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true, versionKey: false },
);

weddingSchema.index({ updatedAt: -1 });

export type WeddingDocument = InferSchemaType<typeof weddingSchema>;
const Wedding = models.Wedding || model("Wedding", weddingSchema);
export default Wedding;
