import test from "node:test";
import assert from "node:assert/strict";
import { scrubReport } from "../../lib/monitoring.ts";

test("error reports carry no guest link, email, phone, headers or body", () => {
  const token = "Ab3_".repeat(11);
  const report = scrubReport({
    message: `Failed for nimal@example.com +94 77 123 4567 /invite/${token}`,
    exception: { values: [{ value: `duplicate key { email: "a.b@mail.lk" }` }] },
    request: { method: "GET", url: `https://site.test/api/couple/${token}?q=Nimal`, headers: { cookie: "secret" }, data: "body" },
    extra: { arguments: ["x"] },
    user: { ip_address: "1.2.3.4" },
  });
  const sent = JSON.stringify(report);
  for (const secret of [token, "nimal@", "a.b@mail", "77 123", "secret", "body", "q=Nimal", "1.2.3.4"]) assert.ok(!sent.includes(secret), secret);
  assert.equal(report.request.url, "https://site.test/api/couple/[hidden]");
});
