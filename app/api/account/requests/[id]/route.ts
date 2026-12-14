import { NextResponse } from "next/server";
import { requireCouple } from "@/lib/server/couple-auth";
import { jsonError, readJson, verifySameOrigin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { notifyAdmin } from "@/lib/server/notify";
import { allowRequest } from "@/lib/server/rate-limit";
import { invalidMessage } from "@/lib/validations/plain-text";
import { requestReplySchema } from "@/lib/validations/request";
import { organizerName } from "@/lib/wedding/events";
import CustomRequest from "@/models/CustomRequest";

/** The owner answers on their own open request. They can never change its status or price. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireCouple();
    if (auth.error) return auth.error;
    const { couple } = auth;
    if (!await allowRequest("custom-reply", 30, 60 * 60_000, couple._id)) return jsonError("Too many messages. Try again later.", 429);
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = requestReplySchema.safeParse(body.data);
    if (!parsed.success) return jsonError(invalidMessage(parsed.error, "Write your message."), 400);
    const { id } = await params;
    await connectToDatabase();
    const filter = { _id: id, coupleId: couple._id, status: { $nin: ["rejected", "completed"] } };
    const record = await CustomRequest.findOneAndUpdate(
      { ...filter, "messages.49": { $exists: false } },
      { $push: { messages: { from: "user", text: parsed.data.text, at: new Date() } } },
      { returnDocument: "after" },
    ).lean<{ eventName: string; status: string }>();
    if (!record) return jsonError("Request not found.", 404);
    // An answer to a question puts the request back in the admin's queue.
    if (record.status === "needs_info") await CustomRequest.updateOne(filter, { $set: { status: "under_review" } });
    await notifyAdmin("request.submitted", { requestId: id, name: organizerName(couple), title: record.eventName, reply: true });
    return NextResponse.json({ success: true, data: null });
  } catch (error) {
    console.error("Replying on a custom request failed:", error);
    return jsonError("Unable to send your message.", 500);
  }
}
