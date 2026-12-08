import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { detectAudioType } from "@/lib/server/image-type";
import { jsonError, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { MAX_MUSIC_BYTES } from "@/lib/wedding/music";
import Image from "@/models/Image";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    if (Number(request.headers.get("content-length")) > MAX_MUSIC_BYTES) return jsonError("Choose a song smaller than 4 MB.", 413);
    const data = Buffer.from(await request.arrayBuffer());
    if (data.length > MAX_MUSIC_BYTES) return jsonError("Choose a song smaller than 4 MB.", 413);
    const contentType = detectAudioType(data);
    if (!contentType) return jsonError("Upload an MP3 or M4A file.", 415);

    await connectToDatabase();
    const song = await Image.create({ data, contentType });
    return NextResponse.json({ success: true, data: { url: `/api/images/${song.id}` } }, { status: 201 });
  } catch (error) {
    console.error("Uploading music failed:", error);
    return jsonError("Unable to upload the song.", 500);
  }
}
