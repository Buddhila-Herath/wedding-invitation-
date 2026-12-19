import assert from "node:assert/strict";
import test from "node:test";
import { canDecide, canSubmitPayment, coupleLoginSchema, coupleRegisterSchema, paymentRejectSchema, paymentSettingsSchema, startWeddingSchema } from "../../lib/validations/couple.ts";
import { deflateSync } from "node:zlib";
import { checkPdf } from "../../lib/validations/receipt.ts";

const good = { groomName: "Kasun", brideName: "Nadeesha", email: " Kasun@Example.com ", password: "correct horse 42", confirmPassword: "correct horse 42" };

test("registration accepts a normal couple and normalises the email", () => {
  const parsed = coupleRegisterSchema.parse(good);
  assert.equal(parsed.email, "kasun@example.com");
  assert.equal(parsed.phone, "");
});

test("registration rejects weak, mismatched or unsafe input", () => {
  assert.equal(coupleRegisterSchema.safeParse({ ...good, password: "short1", confirmPassword: "short1" }).success, false);
  assert.equal(coupleRegisterSchema.safeParse({ ...good, password: "nonumbersatall", confirmPassword: "nonumbersatall" }).success, false);
  assert.equal(coupleRegisterSchema.safeParse({ ...good, confirmPassword: "different pass 42" }).success, false);
  assert.equal(coupleRegisterSchema.safeParse({ ...good, groomName: "<script>x</script>" }).success, false);
  assert.equal(coupleRegisterSchema.safeParse({ ...good, groomName: "" }).success, false);
  assert.equal(coupleRegisterSchema.safeParse({ ...good, phone: "call me" }).success, false);
  assert.equal(coupleRegisterSchema.safeParse({ ...good, role: "admin" }).success, false, "extra fields are refused");
});

test("login and template choice only accept their own fields", () => {
  assert.equal(coupleLoginSchema.safeParse({ email: "a@b.co", password: "x" }).success, true);
  assert.equal(coupleLoginSchema.safeParse({ email: "a@b.co", password: "x", weddingId: "other" }).success, false);
  assert.equal(startWeddingSchema.safeParse({ templateId: "royal-maroon" }).success, true);
  assert.equal(startWeddingSchema.safeParse({ templateId: "../admin" }).success, false);
});

test("payment state rules: decide only pending, resubmit only after rejection", () => {
  assert.equal(canDecide("pending"), true);
  assert.equal(canDecide("approved"), false);
  assert.equal(canDecide("rejected"), false);
  assert.equal(canSubmitPayment(null), true);
  assert.equal(canSubmitPayment({ status: "rejected" }), true);
  assert.equal(canSubmitPayment({ status: "pending" }), false);
  assert.equal(canSubmitPayment({ status: "approved" }), false);
});

test("rejecting needs a reason; bank details are validated", () => {
  assert.equal(paymentRejectSchema.safeParse({ note: "" }).success, false);
  assert.equal(paymentRejectSchema.safeParse({ note: "Amount is wrong" }).success, true);
  const bank = { accountName: "A Perera", bankName: "BOC", accountNumber: "1234 5678", branch: "", instructions: "Use your names", currency: "lkr" };
  assert.equal(paymentSettingsSchema.parse(bank).currency, "LKR");
  assert.equal(paymentSettingsSchema.safeParse({ ...bank, currency: "RUPEES" }).success, false);
  assert.equal(paymentSettingsSchema.safeParse({ ...bank, accountNumber: "<b>1</b>" }).success, false);
});

test("receipt PDFs: plain ones pass, scripted ones and non-PDFs do not", () => {
  const enc = (text) => new TextEncoder().encode(text);
  assert.equal(checkPdf(enc("%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj")), "ok");
  assert.equal(checkPdf(enc("%PDF-1.7\n<< /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >>")), "risky");
  assert.equal(checkPdf(enc("%PDF-1.4\n<< /Type /EmbeddedFile >>")), "risky");
  assert.equal(checkPdf(enc("<html>not a pdf</html>")), null);
  // Hidden inside a compressed part, spelled with #xx, or locked with a password.
  const packed = Buffer.concat([Buffer.from("%PDF-1.7\n1 0 obj << /Type /ObjStm /Filter /FlateDecode >>\nstream\n"), deflateSync("<< /S /JavaScript >>"), Buffer.from("\nendstream endobj")]);
  assert.equal(checkPdf(packed), "risky");
  assert.equal(checkPdf(enc("%PDF-1.7\n<< /S /J#61vaScript >>")), "risky");
  assert.equal(checkPdf(enc("%PDF-1.7\ntrailer << /Encrypt 5 0 R >>")), "risky");
});
