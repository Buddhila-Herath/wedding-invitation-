import { model, models, Schema, type InferSchemaType } from "mongoose";

const weddingTemplateSchema = new Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    category: { type: String, trim: true, maxlength: 40, default: "" },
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

export type WeddingTemplateDocument = InferSchemaType<typeof weddingTemplateSchema>;
const WeddingTemplateModel = models.WeddingTemplate || model("WeddingTemplate", weddingTemplateSchema);
export default WeddingTemplateModel;
