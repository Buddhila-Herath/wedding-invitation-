import { model, models, Schema } from "mongoose";

const imageSchema = new Schema(
  {
    data: { type: Buffer, required: true },
    contentType: { type: String, enum: ["image/jpeg", "image/png", "image/webp", "audio/mpeg", "audio/mp4"], required: true },
  },
  { timestamps: true, versionKey: false },
);

const Image = models.Image || model("Image", imageSchema);
export default Image;
