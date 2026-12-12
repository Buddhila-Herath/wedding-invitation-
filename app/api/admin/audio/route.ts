import { jsonError, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { saveAudioUpload } from "@/lib/server/uploads";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    return await saveAudioUpload(request);
  } catch (error) {
    console.error("Uploading music failed:", error);
    return jsonError("Unable to upload the song.", 500);
  }
}
