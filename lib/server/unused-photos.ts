import Image from "@/models/Image";
import Wedding from "@/models/Wedding";
import WeddingTemplate from "@/models/WeddingTemplate";

/** Uploads younger than this may still be waiting for "Save", so they are left alone. */
const GRACE_MS = 24 * 60 * 60 * 1000;

/** Uploaded photos no site and no template preview uses any more. */
export async function findUnusedPhotoIds(graceMs = GRACE_MS) {
  const [weddings, templates, images] = await Promise.all([
    Wedding.find().select("content").lean(),
    WeddingTemplate.find().select("previewImageUrl").lean(),
    Image.find({ createdAt: { $lt: new Date(Date.now() - graceMs) } }).select("_id").lean(),
  ]);
  const used = new Set(JSON.stringify([weddings, templates]).match(/\/api\/images\/[a-f0-9]{24}/g) ?? []);
  return images.map((image) => String(image._id)).filter((id) => !used.has(`/api/images/${id}`));
}
