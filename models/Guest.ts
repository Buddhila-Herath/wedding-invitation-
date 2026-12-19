import { model, models, Schema, type InferSchemaType } from "mongoose";

export type GuestType = "individual" | "family" | "couple";
export type InvitationStatus = "active" | "revoked";

const guestSchema = new Schema(
  {
    weddingId: { type: String, default: "primary", required: true, index: true },
    guestType: { type: String, enum: ["individual", "family", "couple"], required: true },
    primaryGuestName: { type: String, required: true, trim: true, maxlength: 100 },
    secondaryGuestName: { type: String, trim: true, maxlength: 100 },
    familyName: { type: String, trim: true, maxlength: 100 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 40 },
    emailSentTo: { type: String, maxlength: 254 },
    emailFailedTo: { type: String, maxlength: 254 },
    whatsAppSentTo: { type: String, maxlength: 40 },
    whatsAppFailedTo: { type: String, maxlength: 40 },
    // Waiting in the WhatsApp Web queue (messages go out one at a time, slowly). Cleared once sent or failed.
    whatsAppQueuedTo: { type: String, maxlength: 40 },
    invitationTokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
      match: /^[a-f0-9]{64}$/,
    },
    invitationStatus: { type: String, enum: ["active", "revoked"], default: "active", required: true },
    rsvpStatus: { type: String, enum: ["pending", "accepted", "declined"], default: "pending" },
    rsvpCount: { type: Number, min: 0, max: 20, default: 0 },
    rsvpMessage: { type: String, trim: true, maxlength: 500 },
    rsvpAt: { type: Date },
    // Opens of the personal link: a refresh within half an hour is not counted again (see lib/guests/views.ts).
    viewCount: { type: Number, min: 0, default: 0 },
    firstViewedAt: { type: Date },
    lastViewedAt: { type: Date },
    // When the last "please reply" reminder went out, and how many were sent.
    reminderSentAt: { type: Date },
    reminderCount: { type: Number, min: 0, default: 0 },
  },
  { timestamps: true, versionKey: false },
);

guestSchema.pre("validate", function () {
  if (this.guestType === "couple" && !this.secondaryGuestName) {
    this.invalidate("secondaryGuestName", "A couple invitation requires a secondary guest name.");
  }
  if (this.guestType !== "couple" && this.secondaryGuestName) {
    this.invalidate("secondaryGuestName", "Only couple invitations may have a secondary guest name.");
  }
  if (this.guestType !== "family" && this.familyName) {
    this.invalidate("familyName", "Only family invitations may have a family name.");
  }
});

guestSchema.index({ weddingId: 1, createdAt: -1 });
guestSchema.index({ primaryGuestName: 1 });
guestSchema.index({ guestType: 1, invitationStatus: 1 });

export type GuestDocument = InferSchemaType<typeof guestSchema>;
const Guest = models.Guest || model("Guest", guestSchema);
export default Guest;
