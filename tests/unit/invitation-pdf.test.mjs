import test from "node:test";
import assert from "node:assert/strict";
import { pdfFromJpeg } from "../../lib/wedding/invitation-pdf.ts";

test("the card PDF holds the picture and a correct index of its parts", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
  const text = Buffer.from(pdfFromJpeg(jpeg, 1240, 1754)).toString("latin1");
  assert.ok(text.startsWith("%PDF-1.4"));
  assert.ok(text.includes(Buffer.from(jpeg).toString("latin1")));
  const table = Number(/startxref\n(\d+)/.exec(text)[1]);
  assert.ok(text.slice(table).startsWith("xref\n0 6"));
  [...text.slice(table).matchAll(/(\d{10}) 00000 n/g)].forEach((entry, index) => assert.ok(text.slice(Number(entry[1])).startsWith(`${index + 1} 0 obj`)));
});
