// Used only by test-api.mjs: stands in for Brevo and Meta so no real message leaves.
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!/api\.brevo\.com|graph\.facebook\.com/.test(url)) return realFetch(input, init);
  const body = String(init?.body ?? "");
  const link = body.match(/https?:\/\/[^\s"<\\]+\/invite\/[A-Za-z0-9_-]{43}/)?.[0];
  if (link) {
    console.log("FAKE_SENT", url.includes("brevo") ? "brevo" : "meta");
    console.log("FAKE_SEND_LINK", link);
  } else {
    // An email with no invitation link is a security alert to the admin.
    console.log("FAKE_ALERT", (body.match(/"textContent":"([^"\\]{0,60})/)?.[1] ?? "").replace(/\s+/g, " "));
  }
  return Response.json({ messageId: "test", messages: [{ id: "test" }] }, { status: url.includes("brevo") ? 201 : 200 });
};
