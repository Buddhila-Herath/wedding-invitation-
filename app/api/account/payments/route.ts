import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { receiptReceivedMail } from "@/lib/mail-messages";
import { mailCouple } from "@/lib/server/mail";
import { audit } from "@/lib/server/audit";
import { findOwnedWedding, requireCouple } from "@/lib/server/couple-auth";
import { jsonError, readBodyLimited, verifySameOrigin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { getPaymentSettings, latestPayment, paymentView, prepareReceipt, RECEIPT_MAX_BYTES, saveReceipt } from "@/lib/server/payments";
import { allowRequest } from "@/lib/server/rate-limit";
import { canSubmitPayment } from "@/lib/validations/couple";
import { findWeddingTemplate } from "@/lib/wedding/templates";
import PaymentRequest from "@/models/PaymentRequest";
import { notifyAdmin } from "@/lib/server/notify";
import Wedding from "@/models/Wedding";
import { eventTypeName, hasCoupleNames, isWedding, organizerName } from "@/lib/wedding/events";

/** The couple sends their bank receipt (raw file body) for the template on their wedding. */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireCouple();
    if (auth.error) return auth.error;
    const { couple } = auth;
    if (!await allowRequest("receipt", 10, 60 * 60_000, couple._id)) return jsonError("Too many uploads. Try again later.", 429);
    const wedding = await findOwnedWedding(couple);
    if (!wedding?.templateId) return jsonError("Choose a template first.", 400);
    if ((wedding.accessStatus ?? "active") === "active") return jsonError("Your site is already unlocked.", 409);
    const previous = await latestPayment(wedding._id);
    if (!canSubmitPayment(previous)) return jsonError("Your receipt is already being checked.", 409);
    const template = await findWeddingTemplate(wedding.templateId);
    if (!template) return jsonError("That template no longer exists. Please choose another.", 400);
    // The site is already on this template, so a hidden one may still be paid for. A wedding needs both names.
    if (isWedding(template) && !hasCoupleNames(couple)) {
      return NextResponse.json({ success: false, error: "Add the groom's and bride's names before paying for a wedding template.", code: "profile_incomplete", needs: ["groomName", "brideName"] }, { status: 409 });
    }

    const upload = await readBodyLimited(request, RECEIPT_MAX_BYTES);
    if (!upload) return jsonError("Choose a receipt smaller than 4 MB.", 413);
    const file = await prepareReceipt(upload);
    if ("error" in file) return jsonError(file.error, 415);

    const settings = await getPaymentSettings();
    const receiptFileId = await saveReceipt(couple._id, file);
    await connectToDatabase();
    const payment = await PaymentRequest.create({
      _id: randomUUID(),
      coupleId: couple._id,
      weddingId: wedding._id,
      templateId: template.id,
      templateNameSnapshot: template.name,
      categorySnapshot: template.category ?? "wedding",
      eventTypeSnapshot: template.eventType ?? "wedding",
      eventLabelSnapshot: wedding.eventLabel || template.eventLabel || "",
      amount: wedding.quotedPrice ?? template.price ?? 0,
      currency: settings.currency,
      receiptFileId,
    });
    await Wedding.updateOne({ _id: wedding._id, coupleId: couple._id }, { $set: { accessStatus: "payment_pending" } });
    await notifyAdmin(previous ? "payment.resubmitted" : "payment.submitted", { paymentId: payment.id, couple: organizerName(couple), template: template.name, eventType: eventTypeName(template) });
    await mailCouple(String(couple._id), receiptReceivedMail(template.name));
    await audit({ action: "payment_submit", outcome: "success", actor: `account:${couple._id}`, weddingId: wedding._id, detail: previous ? "resubmitted" : "first receipt" });
    return NextResponse.json({ success: true, data: { payment: paymentView(payment.toObject()), resubmitted: Boolean(previous) } }, { status: 201 });
  } catch (error) {
    console.error("Uploading a payment receipt failed:", error);
    return jsonError("Unable to upload the receipt.", 500);
  }
}
