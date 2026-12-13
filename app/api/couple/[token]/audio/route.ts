import { findCoupleWedding } from "@/lib/server/couple";
import { jsonError, verifySameOrigin } from "@/lib/server/http";
import { allowFor } from "@/lib/server/rate-limit";
import { saveAudioUpload } from "@/lib/server/uploads";

/** Signed-in couple accounts only; old private guest-list links cannot upload. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const wedding = await findCoupleWedding((await params).token);
    if (!wedding?.viaAccount) return jsonError("Sign in to your couple account to upload.", 403);
    if (!await allowFor("couple-upload", wedding._id, 120, 60 * 60_000)) return jsonError("Too many uploads. Try again later.", 429);
    return await saveAudioUpload(request);
  } catch (error) {
    console.error("Couple song upload failed:", error);
    return jsonError("Unable to upload the song.", 500);
  }
}
