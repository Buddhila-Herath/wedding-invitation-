import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requestReceivedMail } from "@/lib/mail-messages";
import { mailCouple } from "@/lib/server/mail";
import { audit } from "@/lib/server/audit";
import { requireCouple } from "@/lib/server/couple-auth";
import { jsonError, readJson, verifySameOrigin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { notifyAdmin } from "@/lib/server/notify";
import { getPaymentSettings } from "@/lib/server/payments";
import { allowRequest } from "@/lib/server/rate-limit";
import { requestView } from "@/lib/server/requests";
import { invalidMessage } from "@/lib/validations/plain-text";
import { customRequestSchema } from "@/lib/validations/request";
import { organizerName } from "@/lib/wedding/events";
import { MAX_OPEN_REQUESTS } from "@/lib/wedding/requests";
import CustomRequest from "@/models/CustomRequest";

/** The signed-in account's own requests, newest first. */
export async function GET() {
  try {
    const auth = await requireCouple();
    if (auth.error) return auth.error;
    await connectToDatabase();
    const [records, settings] = await Promise.all([
      CustomRequest.find({ coupleId: auth.couple._id }).sort({ createdAt: -1 }).limit(50).lean<Record<string, unknown>[]>(),
      getPaymentSettings(),
    ]);
    return NextResponse.json({ success: true, data: { requests: records.map((record) => requestView(record, settings.currency)) } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Listing custom requests failed:", error);
    return jsonError("Unable to load your requests.", 500);
  }
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireCouple();
    if (auth.error) return auth.error;
    const { couple } = auth;
    if (!await allowRequest("custom-request", 10, 60 * 60_000, couple._id)) return jsonError("Too many requests. Try again later.", 429);
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = customRequestSchema.safeParse(body.data);
    if (!parsed.success) return jsonError(invalidMessage(parsed.error, "Please check your request."), 400);
    await connectToDatabase();
    if (await CustomRequest.countDocuments({ coupleId: couple._id, status: { $nin: ["rejected", "completed"] } }) >= MAX_OPEN_REQUESTS) {
      return jsonError(`You already have ${MAX_OPEN_REQUESTS} open requests. Please wait for a reply.`, 409);
    }
    const record = await CustomRequest.create({ _id: randomUUID(), coupleId: couple._id, ...parsed.data });
    await notifyAdmin("request.submitted", { requestId: record.id, name: organizerName(couple), title: parsed.data.eventName });
    await mailCouple(String(couple._id), requestReceivedMail(parsed.data.eventName));
    await audit({ action: "custom_request", outcome: "success", actor: `account:${couple._id}`, detail: parsed.data.kind });
    return NextResponse.json({ success: true, data: { id: record.id } }, { status: 201 });
  } catch (error) {
    console.error("Saving a custom request failed:", error);
    return jsonError("Unable to send your request.", 500);
  }
}
