import { NextResponse } from "next/server";
import { requireCouple } from "@/lib/server/couple-auth";
import { jsonError, readBodyLimited, verifySameOrigin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { prepareReceipt, RECEIPT_MAX_BYTES, saveReceipt } from "@/lib/server/payments";
import { allowRequest } from "@/lib/server/rate-limit";
import { MAX_REQUEST_FILES } from "@/lib/wedding/requests";
import CustomRequest from "@/models/CustomRequest";
import Receipt from "@/models/Receipt";

/** A reference image or PDF for the owner's request (raw file body), kept private like a receipt. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireCouple();
    if (auth.error) return auth.error;
    const { couple } = auth;
    if (!await allowRequest("request-file", 20, 60 * 60_000, couple._id)) return jsonError("Too many uploads. Try again later.", 429);
    const { id } = await params;
    await connectToDatabase();
    const room = { _id: id, coupleId: couple._id, [`files.${MAX_REQUEST_FILES - 1}`]: { $exists: false } };
    if (!await CustomRequest.exists(room)) return jsonError("Request not found, or it already has its files.", 404);
    const upload = await readBodyLimited(request, RECEIPT_MAX_BYTES);
    if (!upload) return jsonError("Choose a file smaller than 4 MB.", 413);
    const file = await prepareReceipt(upload);
    if ("error" in file) return jsonError("Upload a JPG, PNG, WebP or PDF file.", 415);
    const fileId = await saveReceipt(couple._id, file);
    let attached = false;
    try {
      attached = (await CustomRequest.updateOne(room, { $push: { files: fileId } })).modifiedCount === 1;
    } finally {
      // Another upload took the last place first, the request is gone, or the write failed: keep no file nothing points to.
      if (!attached) await Receipt.deleteOne({ _id: fileId, coupleId: couple._id }).catch(() => undefined);
    }
    if (!attached) return jsonError("The request is gone or already has its files.", 409);
    return NextResponse.json({ success: true, data: null }, { status: 201 });
  } catch (error) {
    console.error("Uploading a request file failed:", error);
    return jsonError("Unable to upload the file.", 500);
  }
}
