import assert from "node:assert/strict";
import test from "node:test";
import { summarise } from "../../lib/analytics.ts";

const now = new Date("2027-03-15T06:00:00Z");
const row = (status, amount, daysAgo, extra = {}) => {
  const date = new Date(now.getTime() - daysAgo * 86_400_000);
  return { status, amount, currency: "LKR", templateName: "Gig Poster", category: "party", submittedAt: date, ...(status === "pending" ? {} : { reviewedAt: date }), ...extra };
};

test("money counts only approved payments in the site currency and chosen period", () => {
  const rows = [row("approved", 8000, 1), row("approved", 12000, 100, { templateName: "Launch Board", category: "corporate" }), row("rejected", 8000, 2), row("pending", 9000, 200), row("approved", 50, 1, { currency: "USD" })];
  const all = summarise(rows, "LKR", "all", (value) => value, now);
  assert.equal(all.revenue, 20000);
  assert.equal(all.sales, 2);
  assert.equal(all.averageSale, 10000);
  assert.deepEqual(all.pending, { count: 1, amount: 9000 });
  assert.equal(all.approvalRate, 67);
  assert.equal(all.otherCurrency, 1);
  assert.deepEqual(all.templates.map((item) => item.label), ["Launch Board", "Gig Poster"]);
  assert.equal(all.months.length, 12);
  assert.equal(all.months.at(-1).amount, 8000);
  assert.equal(all.months.reduce((sum, month) => sum + month.amount, 0), 20000);

  const recent = summarise(rows, "LKR", "30", (value) => value, now);
  assert.equal(recent.revenue, 8000);
  assert.equal(recent.approvalRate, 50);
  assert.equal(recent.pending.count, 1, "waiting payments do not age out");
});

test("an empty business shows zeros, not errors", () => {
  const none = summarise([], "LKR", "all", (value) => value, now);
  assert.equal(none.revenue, 0);
  assert.equal(none.averageSale, 0);
  assert.equal(none.approvalRate, null);
  assert.deepEqual(none.templates, []);
});
