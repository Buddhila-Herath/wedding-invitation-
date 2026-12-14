import { jsonError, requireAdmin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { receiptResponse } from "@/lib/server/payments";
import CustomRequest from "@/models/CustomRequest";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; fileId: string }> }) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const { id, fileId } = await params;
    await connectToDatabase();
    if (!await CustomRequest.exists({ _id: id, files: fileId })) return jsonError("File not found.", 404);
    return await receiptResponse(fileId) ?? jsonError("File not found.", 404);
  } catch (error) {
    console.error("Loading a request file failed:", error);
    return jsonError("Unable to load the file.", 500);
  }
}
