import Image from "@/models/Image";
import Wedding from "@/models/Wedding";

/** Uploads younger than this may still be waiting for "Save", so they are left alone. */
const GRACE_MS = 24 * 60 * 60 * 1000;

export async function findUnusedPhotoIds() {
  const [weddings, images] = await Promise.all([
    Wedding.find().select("content").lean(),
    Image.find({ createdAt: { $lt: new Date(Date.now() - GRACE_MS) } }).select("_id").lean(),
  ]);
  const used = new Set(JSON.stringify(weddings).match(/\/api\/images\/[a-f0-9]{24}/g) ?? []);
  return images.map((image) => String(image._id)).filter((id) => !used.has(`/api/images/${id}`));
}
