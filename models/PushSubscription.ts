import { model, models, Schema } from "mongoose";

/** One browser or phone that agreed to receive notifications for the admin or a couple account. */
const pushSubscriptionSchema = new Schema(
  {
    ownerType: { type: String, enum: ["admin", "couple"], required: true },
    ownerId: { type: String, required: true },
    endpoint: { type: String, required: true, unique: true, maxlength: 1000 },
    keys: {
      p256dh: { type: String, required: true, maxlength: 200 },
      auth: { type: String, required: true, maxlength: 100 },
    },
    deviceLabel: { type: String, trim: true, maxlength: 120, default: "" },
  },
  { timestamps: true, versionKey: false },
);
pushSubscriptionSchema.index({ ownerType: 1, ownerId: 1 });

const PushSubscriptionModel = models.PushSubscription || model("PushSubscription", pushSubscriptionSchema);
export default PushSubscriptionModel;
