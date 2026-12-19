import { model, models, Schema } from "mongoose";

/** The admin's default WhatsApp wording for every site: { en: { invitation, reminder }, si: {...}, ta: {...} }. One record, id "primary". */
const kinds = { invitation: { type: String, maxlength: 800, default: "" }, reminder: { type: String, maxlength: 800, default: "" } };

const whatsAppSettingsSchema = new Schema(
  {
    _id: { type: String, default: "primary" },
    wording: {
      en: { type: new Schema(kinds, { _id: false }), default: () => ({}) },
      si: { type: new Schema(kinds, { _id: false }), default: () => ({}) },
      ta: { type: new Schema(kinds, { _id: false }), default: () => ({}) },
    },
  },
  { timestamps: true, versionKey: false },
);

const WhatsAppSettings = models.WhatsAppSettings || model("WhatsAppSettings", whatsAppSettingsSchema);
export default WhatsAppSettings;
