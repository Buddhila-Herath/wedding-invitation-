import { jsonError, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { savePhotoUpload } from "@/lib/server/uploads";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    return await savePhotoUpload(request);
  } catch (error) {
    console.error("Uploading photo failed:", error);
    return jsonError("Unable to upload the photo.", 500);
  }
}
