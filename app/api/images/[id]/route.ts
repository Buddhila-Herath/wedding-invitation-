import { isValidObjectId } from "mongoose";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError } from "@/lib/server/http";
import Image from "@/models/Image";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!isValidObjectId(id)) return jsonError("Photo not found.", 404);
    await connectToDatabase();
    const image = await Image.findById(id);
    if (!image) return jsonError("Photo not found.", 404);
    const data = new Uint8Array(image.data);
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range") ?? "");
    const start = range ? Number(range[1]) : 0;
    const end = range?.[2] ? Math.min(Number(range[2]), data.length - 1) : data.length - 1;
    const partial = Boolean(range) && start <= end;
    return new Response(partial ? data.slice(start, end + 1) : data, {
      status: partial ? 206 : 200,
      headers: {
        "Accept-Ranges": "bytes",
        ...(partial ? { "Content-Range": `bytes ${start}-${end}/${data.length}` } : {}),
        "Content-Type": image.contentType,
        // A new upload gets a new address, so this one never changes.
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Loading photo failed:", error);
    return jsonError("Unable to load the photo.", 500);
  }
}
