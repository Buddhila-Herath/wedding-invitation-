import { model, models, Schema, type InferSchemaType } from "mongoose";
import { EVENT_TYPES, isWedding } from "@/lib/wedding/events";
import { LANGUAGES } from "@/lib/i18n/messages";

/**
 * Groom and bride names are needed by weddings only. On an update query Mongoose sees only the
 * update, not the stored site: when the update does not set the event type, the route has already
 * checked the names for the stored type (siteDetailsProblem), so the model does not guess.
 */
function needsCoupleNames(this: { get?: (path: string) => unknown; getUpdate?: () => unknown; eventType?: unknown } | undefined) {
  if (typeof this?.getUpdate === "function") {
    const type = this.get?.("eventType");
    return typeof type === "string" ? isWedding(type) : false;
  }
  const type = typeof this?.get === "function" ? this.get("eventType") : this?.eventType;
  return isWedding(typeof type === "string" ? type : undefined);
}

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
    // Never empty: a site without one (every site made before events existed) is a wedding.
    eventType: { type: String, enum: EVENT_TYPES, default: "wedding" },
    // The language guests see on their invitation (the owner chooses it after purchase). Missing = English.
    language: { type: String, enum: LANGUAGES, default: "en" },
    groomName: { type: String, required: needsCoupleNames, trim: true, maxlength: 100, default: "" },
    brideName: { type: String, required: needsCoupleNames, trim: true, maxlength: 100, default: "" },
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
    // Details of events other than weddings. Weddings keep using the fields above.
    eventTitle: { type: String, trim: true, maxlength: 150, default: "" },
    hostName: { type: String, trim: true, maxlength: 150, default: "" },
    eventDate: { type: String, trim: true, default: "", validate: (value: string) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value) },
    eventTime: { type: String, trim: true, maxlength: 40, default: "" },
    eventDescription: { type: String, trim: true, maxlength: 2000, default: "" },
    // The organizer's own word for their event ("Art Exhibition"), and a price quoted for their request.
    eventLabel: { type: String, trim: true, maxlength: 60, default: "" },
    quotedPrice: { type: Number, min: 1 },
    contactName: { type: String, trim: true, maxlength: 100, default: "" },
    // Shown to guests when filled in.
    contactPhone: { type: String, trim: true, maxlength: 40, default: "" },
    // The owner's own wording for WhatsApp messages sent from the linked number. Empty = use the admin's / built-in text.
    whatsappInvitationText: { type: String, trim: true, maxlength: 800, default: "" },
    whatsappReminderText: { type: String, trim: true, maxlength: 800, default: "" },
    content: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true, versionKey: false },
);

weddingSchema.index({ updatedAt: -1 });
// Ownership is coupleId; an account's sites are found through it.
weddingSchema.index({ coupleId: 1, updatedAt: -1 });

export type WeddingDocument = InferSchemaType<typeof weddingSchema>;
const Wedding = models.Wedding || model("Wedding", weddingSchema);
export default Wedding;
