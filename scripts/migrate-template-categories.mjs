// Optional deployment step: converts templates saved before event types existed.
// Their old style label ("Floral", "Modern") moves to styleTag unless one is set, the category
// becomes "wedding" and a missing event type becomes "wedding". Safe to run any number of times:
// converted templates are never touched, and each update only applies if the record is unchanged.
//
//   npm run templates:migrate
import mongoose from "mongoose";
import { normalizeTemplate } from "../lib/wedding/events.ts";

const { MONGODB_URI } = process.env;
if (!MONGODB_URI) throw new Error("Set MONGODB_URI (for example in .env.local) before running the migration.");

try {
  await mongoose.connect(MONGODB_URI, { bufferCommands: false });
  const templates = mongoose.connection.db.collection("weddingtemplates");
  let converted = 0;
  let skipped = 0;
  for await (const template of templates.find({})) {
    const fixed = normalizeTemplate(template);
    const changes = {};
    for (const key of ["category", "eventType", "styleTag", "isPublic"]) {
      if (fixed[key] !== undefined && fixed[key] !== template[key]) changes[key] = fixed[key];
    }
    if (Object.keys(changes).length === 0) {
      skipped += 1;
      continue;
    }
    // Guarded by the values we read, so a template edited meanwhile is left alone.
    const guard = { _id: template._id, category: template.category ?? null, eventType: template.eventType ?? null };
    const result = await templates.updateOne(guard, { $set: { ...changes, updatedAt: new Date() } });
    if (result.modifiedCount === 1) converted += 1;
    else skipped += 1;
  }
  console.log(`Templates converted: ${converted}. Already up to date or skipped: ${skipped}.`);
} finally {
  await mongoose.disconnect();
}
