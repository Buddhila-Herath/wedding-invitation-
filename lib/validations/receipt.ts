/** PDF parts that can run code or carry other files. A bank receipt never needs them. */
const RISKY_PDF = /\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia|XFA)\b/;

/** "ok" for a plain PDF, "risky" for one with scripts or attachments, null when it is not a PDF at all. */
export function checkPdf(bytes: Uint8Array): "ok" | "risky" | null {
  const text = Buffer.from(bytes).toString("latin1");
  if (!text.startsWith("%PDF-")) return null;
  return RISKY_PDF.test(text) ? "risky" : "ok";
}
