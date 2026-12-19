import { findCoupleWedding } from "@/lib/server/couple";
import { jsonError, verifySameOrigin } from "@/lib/server/http";
import { listQueue, listRecipients, sendInvitations } from "@/lib/server/send";

type RouteContext = { params: Promise<{ token: string }> };
const gone = () => jsonError("This link is not active. Ask your planner for a new one.", 404);

export async function GET(request: Request, { params }: RouteContext) {
  void request.url;
  try {
    const wedding = await findCoupleWedding((await params).token);
    if (!wedding) return gone();
    return new URL(request.url).searchParams.get("queue") === "1" ? await listQueue(wedding._id) : await listRecipients(wedding._id);
  } catch (error) {
    console.error("Listing the couple's recipients failed:", error);
    return jsonError("Unable to load your guests.", 500);
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const wedding = await findCoupleWedding((await params).token);
    return wedding ? await sendInvitations(request, wedding._id, `couple:${wedding._id}`) : gone();
  } catch (error) {
    console.error("Sending the couple's invitations failed:", error);
    return jsonError("Unable to send the invitations.", 500);
  }
}
