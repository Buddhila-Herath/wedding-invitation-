import { model, models, Schema, type InferSchemaType } from "mongoose";
import { EVENT_CATEGORIES, EVENT_TYPES, normalizeTemplate } from "@/lib/wedding/events";

const weddingTemplateSchema = new Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    // Event category for the gallery. Before event types existed this held a style label; see styleTag.
    category: { type: String, enum: EVENT_CATEGORIES, default: "wedding" },
    eventType: { type: String, enum: EVENT_TYPES, default: "wedding" },
    eventLabel: { type: String, trim: true, maxlength: 60, default: "" },
    styleTag: { type: String, trim: true, maxlength: 40, default: "" },
    // Hidden templates are not sold any more; sites already using them keep working.
    isPublic: { type: Boolean, default: true },
    previewImageUrl: { type: String, trim: true, maxlength: 2048, default: "" },
    inviteMessage: { type: String, trim: true, maxlength: 500, default: "" },
    // What a couple pays to use it; 0 means free.
    price: { type: Number, min: 0, max: 10_000_000, default: 0 },
    // Set on a template made for one organizer: nobody else can see or choose it.
    ownerCoupleId: { type: String, index: true, sparse: true },
    theme: { type: String, enum: ["classic", "rose", "garden"], required: true },
    style: { type: Schema.Types.Mixed, default: {} },
    sections: {
      type: [String],
      enum: ["hero", "couple", "story", "countdown", "details", "invitation"],
      required: true,
    },
  },
  { timestamps: true, versionKey: false },
);

// A template saved before event types existed may still carry a style label as its category.
weddingTemplateSchema.pre("validate", function convertLegacyCategory() {
  const fixed = normalizeTemplate({ category: this.get("category"), eventType: this.get("eventType"), styleTag: this.get("styleTag"), isPublic: this.get("isPublic") });
  this.set({ category: fixed.category, eventType: fixed.eventType, styleTag: fixed.styleTag ?? this.get("styleTag"), isPublic: fixed.isPublic });
});

export type WeddingTemplateDocument = InferSchemaType<typeof weddingTemplateSchema>;
const WeddingTemplateModel = models.WeddingTemplate || model("WeddingTemplate", weddingTemplateSchema);
export default WeddingTemplateModel;
