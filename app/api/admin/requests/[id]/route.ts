import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { jsonError, readJson, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { notifyCouple } from "@/lib/server/notify";
import { invalidMessage } from "@/lib/validations/plain-text";
import { requestUpdateSchema } from "@/lib/validations/request";
import { STATUS_LABELS, type RequestStatus } from "@/lib/wedding/requests";
import CustomRequest from "@/models/CustomRequest";

/** The admin moves a request along: status, private note, a message to the user, the quoted price. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = requestUpdateSchema.safeParse(body.data);
    if (!parsed.success) return jsonError(invalidMessage(parsed.error, "Check the values and try again."), 400);
    const { status, adminNote, message, quotedPrice } = parsed.data;
    const { id } = await params;
    await connectToDatabase();
    const record = await CustomRequest.findById(id);
    if (!record) return jsonError("Request not found.", 404);
    if (status === "approved" && !(quotedPrice ?? record.quotedPrice)) return jsonError("Set a price to approve this request.", 400);
    const changed = (status && status !== record.status) || message || (quotedPrice && quotedPrice !== record.quotedPrice);
    if (status) record.status = status;
    if (adminNote !== undefined) record.adminNote = adminNote;
    if (quotedPrice) record.quotedPrice = quotedPrice;
    if (message) record.messages.push({ from: "admin", text: message, at: new Date() });
    await record.save();
    // A private note alone is nobody else's business.
    if (changed) await notifyCouple(record.coupleId, "request.updated", { requestId: id, title: record.eventName, status: STATUS_LABELS[record.status as RequestStatus] });
    await audit({ action: "custom_request_update", outcome: "success", actor: `admin:${auth.admin._id}`, detail: record.status });
    return NextResponse.json({ success: true, data: null });
  } catch (error) {
    console.error("Updating a custom request failed:", error);
    return jsonError("Unable to update the request.", 500);
  }
}
