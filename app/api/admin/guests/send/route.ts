import { jsonError, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { listQueue, listRecipients, sendInvitations } from "@/lib/server/send";

const weddingOf = (request: Request) => {
  const id = new URL(request.url).searchParams.get("weddingId") ?? "primary";
  return /^[A-Za-z0-9-]{1,80}$/.test(id) ? id : null;
};

export async function GET(request: Request) {
  void request.url;
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const weddingId = weddingOf(request);
    if (!weddingId) return jsonError("Wedding site not found.", 404);
    // ?queue=1 is the cheap check the sending panel repeats while messages are waiting.
    return new URL(request.url).searchParams.get("queue") === "1" ? await listQueue(weddingId) : await listRecipients(weddingId);
  } catch (error) {
    console.error("Listing recipients failed:", error);
    return jsonError("Unable to load the guests.", 500);
  }
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const weddingId = weddingOf(request);
    return weddingId ? await sendInvitations(request, weddingId, `admin:${auth.admin._id}`) : jsonError("Wedding site not found.", 404);
  } catch (error) {
    console.error("Sending invitations failed:", error);
    return jsonError("Unable to send the invitations.", 500);
  }
}
