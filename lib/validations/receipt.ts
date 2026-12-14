import { inflateSync } from "node:zlib";

/** PDF parts that can run code, send data or carry other files. A bank receipt never needs them. */
const RISKY_PDF = /\/(JavaScript|JS|Launch|EmbeddedFile|EmbeddedFiles|RichMedia|XFA|SubmitForm|ImportData|GoToE|GoToR)(?![A-Za-z0-9])/;

/** PDF lets any letter of a name be written as #xx, which would hide it from a plain search. */
const decodeNames = (text: string) => text.replace(/#([0-9a-fA-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));

const MAX_UNPACKED = 20 * 1024 * 1024;

/** The compressed parts of a PDF, unpacked. Parts that are not zlib data (photos, for one) are skipped. */
function* unpacked(bytes: Buffer) {
  let room = MAX_UNPACKED;
  let at = 0;
  for (;;) {
    const start = bytes.indexOf("stream", at);
    if (start < 0) return;
    let from = start + 6;
    if (bytes[from] === 13) from += 1;
    if (bytes[from] === 10) from += 1;
    const end = bytes.indexOf("endstream", from);
    if (end < 0) return;
    at = end + 9;
    try {
      const data = inflateSync(bytes.subarray(from, end), { maxOutputLength: Math.max(1, room) });
      room -= data.length;
      yield data.toString("latin1");
    } catch (error) {
      // More than any receipt unpacks to: treat it as hostile.
      if ((error as NodeJS.ErrnoException).code === "ERR_BUFFER_TOO_LARGE") yield "/Launch";
    }
  }
}

/**
 * "ok" for a plain PDF, "risky" for one with scripts, attachments or a password (which cannot be checked),
 * null when it is not a PDF at all.
 */
export function checkPdf(bytes: Uint8Array): "ok" | "risky" | null {
  const buffer = Buffer.from(bytes);
  const text = buffer.toString("latin1");
  if (!text.startsWith("%PDF-")) return null;
  const plain = decodeNames(text);
  if (RISKY_PDF.test(plain) || /\/Encrypt(?![A-Za-z0-9])/.test(plain)) return "risky";
  // Object lists packed any other way than zlib cannot be read here, so they are refused.
  if (/\/ObjStm[^>]{0,300}\/(ASCIIHexDecode|ASCII85Decode|LZWDecode|RunLengthDecode)|\/(ASCIIHexDecode|ASCII85Decode|LZWDecode|RunLengthDecode)[^>]{0,300}\/ObjStm/.test(plain)) return "risky";
  for (const part of unpacked(buffer)) if (RISKY_PDF.test(decodeNames(part))) return "risky";
  return "ok";
}
