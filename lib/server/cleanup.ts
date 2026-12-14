import { allowFor } from "@/lib/server/rate-limit";
import { connectToDatabase } from "@/lib/server/mongodb";
import { findUnusedPhotoIds } from "@/lib/server/unused-photos";
import CustomRequest from "@/models/CustomRequest";
import Image from "@/models/Image";
import PaymentRequest from "@/models/PaymentRequest";
import Receipt from "@/models/Receipt";

const DAY = 24 * 60 * 60_000;
/** How long the file of a rejected payment or a closed request is kept. */
const KEEP_MS = 180 * DAY;

/**
 * Deletes files nobody needs, at most once a day. Receipts of approved and waiting payments are
 * business records and are never touched. Never throws.
 */
export async function cleanOldFiles() {
  try {
    if (!await allowFor("cleanup", "files", 1, DAY)) return;
    await connectToDatabase();
    const old = new Date(Date.now() - KEEP_MS);
    const [payments, requests] = await Promise.all([
      PaymentRequest.find().select("receiptFileId status reviewedAt").lean<{ receiptFileId: string; status: string; reviewedAt?: Date }[]>(),
      CustomRequest.find().select("files status updatedAt").lean<{ files?: string[]; status: string; updatedAt: Date }[]>(),
    ]);
    const keep = [
      ...payments.filter((payment) => !(payment.status === "rejected" && payment.reviewedAt && payment.reviewedAt < old)).map((payment) => payment.receiptFileId),
      ...requests.filter((request) => !((request.status === "rejected" || request.status === "completed") && request.updatedAt < old)).flatMap((request) => request.files ?? []),
    ];
    // A day's grace: a file is saved just before the record that points at it.
    const receipts = await Receipt.deleteMany({ _id: { $nin: keep }, createdAt: { $lt: new Date(Date.now() - DAY) } });
    // A week for photos: an editor may be left open before "Save".
    const photos = await Image.deleteMany({ _id: { $in: await findUnusedPhotoIds(7 * DAY) } });
    if (receipts.deletedCount || photos.deletedCount) console.info(`Cleanup removed ${receipts.deletedCount} old files and ${photos.deletedCount} unused photos or songs.`);
  } catch (error) {
    console.error("Cleaning old files failed:", error);
  }
}
