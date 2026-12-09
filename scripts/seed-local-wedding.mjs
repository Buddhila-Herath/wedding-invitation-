import mongoose from "mongoose";
import { DEFAULT_WEDDING_CONTENT } from "../lib/wedding/default-content.ts";

const uri = process.env.MONGODB_URI;
if (!uri) {
  throw new Error("Set MONGODB_URI to a local MongoDB URI before seeding sample wedding data.");
}

const parsedUri = new URL(uri);
const hostname = parsedUri.hostname.replace(/^\[|\]$/g, "");
if (parsedUri.protocol !== "mongodb:" || !["localhost", "127.0.0.1", "::1"].includes(hostname)) {
  throw new Error("Sample seeding is restricted to mongodb://localhost, 127.0.0.1, or ::1.");
}

try {
  await mongoose.connect(uri, { bufferCommands: false });
  const weddings = mongoose.connection.collection("weddings");
  if (await weddings.findOne({ _id: "primary" })) {
    throw new Error("A wedding record already exists; sample seeding will not overwrite it.");
  }

  const now = new Date();
  await weddings.insertOne({
    _id: "primary",
    groomName: "Sample Groom",
    brideName: "Sample Bride",
    weddingDate: "2027-09-18",
    weddingTime: "4:30 PM",
    venueName: "Sample Wedding Venue",
    venueAddress: "Colombo, Sri Lanka",
    googleMapsUrl: "",
    dressCode: "Formal",
    weddingDescription: "Sample data for local development. Replace before publishing.",
    content: DEFAULT_WEDDING_CONTENT,
    createdAt: now,
    updatedAt: now,
  });
  console.log("Created a sample wedding record in the local MongoDB database.");
} catch (error) {
  const message = error instanceof Error
    ? error.message.replaceAll(uri, "[redacted MongoDB URI]")
    : "Unknown error.";
  console.error("Local sample wedding seeding failed:", message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
