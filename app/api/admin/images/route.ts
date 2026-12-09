import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { detectImageType } from "@/lib/server/image-type";
import { jsonError, readBodyLimited, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { cleanImage } from "@/lib/server/clean-image";
import { PHOTO_RULES } from "@/lib/wedding/photo-rules";
import Image from "@/models/Image";

const MAX_BYTES = PHOTO_RULES.maxUploadBytes;

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const upload = await readBodyLimited(request, MAX_BYTES);
    if (!upload) return jsonError("Choose a photo smaller than 2 MB.", 413);
    const contentType = detectImageType(upload);
    if (!contentType) return jsonError("Upload a JPG, PNG or WebP photo.", 415);
    const data = await cleanImage(upload, contentType);
    if (!data) return jsonError("That file could not be read as a photo.", 415);

    await connectToDatabase();
    const image = await Image.create({ data, contentType });
    return NextResponse.json({ success: true, data: { url: `/api/images/${image.id}` } }, { status: 201 });
  } catch (error) {
    console.error("Uploading photo failed:", error);
    return jsonError("Unable to upload the photo.", 500);
  }
}
