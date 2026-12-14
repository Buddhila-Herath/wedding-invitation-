import { randomUUID } from "node:crypto";
import { connectToDatabase } from "@/lib/server/mongodb";
import { cleanImage } from "@/lib/server/clean-image";
import { detectImageType } from "@/lib/server/image-type";
import { checkPdf } from "@/lib/validations/receipt";
import { findWeddingTemplate } from "@/lib/wedding/templates";
import { CATEGORY_LABELS, eventTypeName, eventTypeOf, isEventCategory } from "@/lib/wedding/events";
import PaymentRequest from "@/models/PaymentRequest";
import PaymentSettings from "@/models/PaymentSettings";
import Receipt from "@/models/Receipt";
import Wedding from "@/models/Wedding";

export const RECEIPT_MAX_BYTES = 4 * 1024 * 1024;

export type PaymentSettingsView = { accountName: string; bankName: string; accountNumber: string; branch: string; instructions: string; currency: string };

export async function getPaymentSettings(): Promise<PaymentSettingsView> {
  await connectToDatabase();
  const saved = await PaymentSettings.findById("primary").lean<Partial<PaymentSettingsView>>();
  return {
    accountName: saved?.accountName ?? "",
    bankName: saved?.bankName ?? "",
    accountNumber: saved?.accountNumber ?? "",
    branch: saved?.branch ?? "",
    instructions: saved?.instructions ?? "",
    currency: saved?.currency || process.env.PAYMENT_CURRENCY?.trim().toUpperCase() || "LKR",
  };
}


/**
 * Checks a receipt from its own bytes. Photos are decoded and re-encoded (dropping hidden data);
 * PDFs must start like a PDF and contain no scripts or embedded files.
 */
export async function prepareReceipt(bytes: Buffer): Promise<{ data: Buffer; contentType: string } | { error: string }> {
  if (bytes.length === 0) return { error: "Choose a receipt file to upload." };
  const imageType = detectImageType(bytes);
  if (imageType) {
    const data = await cleanImage(bytes, imageType, { maxSide: 2400, quality: 82 });
    return data ? { data, contentType: imageType } : { error: "That file could not be read as a photo." };
  }
  const pdf = checkPdf(bytes);
  if (pdf) {
    if (pdf === "risky") return { error: "This PDF has scripts, attachments or a password. Please upload a photo or a plain PDF of the receipt." };
    return { data: bytes, contentType: "application/pdf" };
  }
  return { error: "Upload the receipt as a JPG, PNG, WebP or PDF file." };
}

export async function saveReceipt(coupleId: string, file: { data: Buffer; contentType: string }) {
  await connectToDatabase();
  const id = randomUUID();
  await Receipt.create({ _id: id, coupleId, ...file });
  return id;
}

/** A receipt file as an HTTP response. Sandboxed so a PDF can never run in this site's origin. */
export async function receiptResponse(id: string, coupleId?: string) {
  await connectToDatabase();
  const receipt = await Receipt.findOne(coupleId ? { _id: id, coupleId } : { _id: id });
  if (!receipt) return null;
  return new Response(new Uint8Array(receipt.data as Buffer), {
    headers: {
      "Content-Type": receipt.contentType,
      "Content-Disposition": `inline; filename="receipt.${receipt.contentType === "application/pdf" ? "pdf" : receipt.contentType.split("/")[1]}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'",
    },
  });
}

export type PaymentView = {
  id: string; status: "pending" | "approved" | "rejected"; templateId: string; templateName: string;
  category: string; categoryName: string; eventType: string; eventTypeName: string;
  amount: number; currency: string; adminNote: string; submittedAt: string; reviewedAt?: string;
};

export function paymentView(payment: Record<string, unknown>): PaymentView {
  return {
    id: String(payment._id),
    status: payment.status as PaymentView["status"],
    templateId: String(payment.templateId),
    templateName: String(payment.templateNameSnapshot),
    // Payments from before event types existed were all for weddings.
    category: isEventCategory(payment.categorySnapshot) ? payment.categorySnapshot : "wedding",
    categoryName: CATEGORY_LABELS[isEventCategory(payment.categorySnapshot) ? payment.categorySnapshot : "wedding"],
    eventType: eventTypeOf({ eventType: payment.eventTypeSnapshot }),
    eventTypeName: eventTypeName({ eventType: payment.eventTypeSnapshot, eventLabel: payment.eventLabelSnapshot }),
    amount: Number(payment.amount),
    currency: String(payment.currency),
    adminNote: String(payment.adminNote ?? ""),
    submittedAt: new Date(payment.submittedAt as Date).toISOString(),
    reviewedAt: payment.reviewedAt ? new Date(payment.reviewedAt as Date).toISOString() : undefined,
  };
}

export async function latestPayment(weddingId: string) {
  await connectToDatabase();
  return PaymentRequest.findOne({ weddingId }).sort({ submittedAt: -1 }).lean<Record<string, unknown> & { status: string }>();
}

/**
 * Approves a pending payment: only a request still pending can change, so two clicks
 * (or two admins) can never approve twice. Unlocks the organizer's own site with the paid-for template,
 * as the kind of event that template is for (a Birthday template unlocks a Birthday workspace).
 */
export async function approvePayment(paymentId: string, adminId: string, note: string) {
  await connectToDatabase();
  const payment = await PaymentRequest.findOneAndUpdate(
    { _id: paymentId, status: "pending" },
    { status: "approved", adminNote: note, reviewedAt: new Date(), reviewedBy: adminId },
    { returnDocument: "after" },
  ).lean<Record<string, unknown> & { weddingId: string; templateId: string; coupleId: string }>();
  if (!payment) return null;
  const template = await findWeddingTemplate(payment.templateId);
  const update: Record<string, unknown> = { accessStatus: "active", templateId: payment.templateId, eventType: eventTypeOf(template ?? { eventType: (payment as Record<string, unknown>).eventTypeSnapshot }) };
  if (template) update["content.design"] = { template: template.theme, sections: template.sections, style: template.style ?? {} };
  await Wedding.updateOne({ _id: payment.weddingId, coupleId: payment.coupleId }, { $set: update });
  return payment;
}

export async function rejectPayment(paymentId: string, adminId: string, note: string) {
  await connectToDatabase();
  const payment = await PaymentRequest.findOneAndUpdate(
    { _id: paymentId, status: "pending" },
    { status: "rejected", adminNote: note, reviewedAt: new Date(), reviewedBy: adminId },
    { returnDocument: "after" },
  ).lean<Record<string, unknown> & { weddingId: string; coupleId: string }>();
  if (!payment) return null;
  // Back to waiting for a (new) payment; an already active wedding stays active.
  await Wedding.updateOne({ _id: payment.weddingId, coupleId: payment.coupleId, accessStatus: "payment_pending" }, { $set: { accessStatus: "draft" } });
  return payment;
}
