import assert from "node:assert/strict";
import test from "node:test";
import { PALETTES, applyPalette, matchPalette } from "../../lib/wedding/palettes.ts";
import { weddingStyleSchema } from "../../lib/wedding/style.ts";

const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test("every palette is valid style data, readable, and uniquely named", () => {
  assert.equal(new Set(PALETTES.map((p) => p.id)).size, PALETTES.length);
  assert.equal(new Set(PALETTES.map((p) => p.name)).size, PALETTES.length);
  for (const p of PALETTES) {
    assert.equal(weddingStyleSchema.safeParse(applyPalette({}, p)).success, true, p.id);
    assert.ok(contrast(p.text, p.background) >= 7, `${p.id} text contrast`);
  }
});

test("applying a palette keeps unrelated style settings and is recognised again", () => {
  const style = { opening: "fog-wipe", headingFont: "lora", layout: "bento" };
  const next = applyPalette(style, PALETTES[0]);
  assert.equal(next.opening, "fog-wipe");
  assert.equal(next.layout, "bento");
  assert.equal(matchPalette(next).id, PALETTES[0].id);
  assert.equal(matchPalette({ accentColor: "#123456" }), undefined);
});
