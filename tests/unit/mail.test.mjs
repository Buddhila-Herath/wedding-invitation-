import assert from "node:assert/strict";
import test from "node:test";
import { adminMail, coupleMail } from "../../lib/mail-messages.ts";

test("the admin is emailed about receipts and requests only", () => {
  const mail = adminMail({ event: "payment.submitted", data: { couple: "Asha", template: "Gig Poster", eventType: "Party" } });
  assert.match(mail.text, /Asha selected Gig Poster/);
  assert.equal(mail.path, "/admin/payments");
  assert.ok(adminMail({ event: "request.submitted", data: { name: "Asha", title: "Charity Night" } }));
  assert.equal(adminMail({ event: "security.alert", data: { text: "x" } }), null);
});

test("owners are emailed about decisions, not about every reply or wish", () => {
  assert.match(coupleMail({ event: "payment.approved", data: { template: "Gig Poster", eventType: "party", eventTypeName: "Party" } }).text, /unlocked/);
  assert.match(coupleMail({ event: "payment.rejected", data: { note: "Blurry photo" } }).text, /Blurry photo/);
  assert.match(coupleMail({ event: "request.updated", data: { title: "Charity Night", status: "Approved" } }).text, /Charity Night/);
  for (const event of ["rsvp.received", "wish.received", "send.completed"]) assert.equal(coupleMail({ event, data: {} }), null);
});
