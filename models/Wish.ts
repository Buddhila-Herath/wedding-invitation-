import { model, models, Schema } from "mongoose";

const wishSchema = new Schema(
  {
    weddingId: { type: String, required: true, index: true },
    guestId: { type: Schema.Types.ObjectId, required: true, unique: true },
    name: { type: String, required: true, maxlength: 200 },
    message: { type: String, required: true, trim: true, maxlength: 300 },
  },
  { timestamps: true, versionKey: false },
);

const Wish = models.Wish || model("Wish", wishSchema);
export default Wish;
