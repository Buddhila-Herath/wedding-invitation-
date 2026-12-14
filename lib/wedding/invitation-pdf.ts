/** The invitation card as a one-page PDF, made in the browser. The guest's private link is never on it. */
export type CardText = {
  top: string;
  names: string[];
  joiner: string;
  invite: string;
  date: string;
  time: string;
  venue: string;
  address: string;
  closing: string;
};

export type CardLook = { background: string; text: string; accent: string; heading: string; body: string };

/** Wraps one JPEG in the smallest valid PDF, on a page of the same shape. */
export function pdfFromJpeg(jpeg: Uint8Array<ArrayBuffer>, width: number, height: number): Uint8Array<ArrayBuffer> {
  const encode = (text: string) => new TextEncoder().encode(text);
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const offsets: number[] = [];
  let length = 0;
  const add = (part: Uint8Array<ArrayBuffer>) => { parts.push(part); length += part.length; };
  const object = (...body: (string | Uint8Array<ArrayBuffer>)[]) => {
    offsets.push(length);
    add(encode(`${offsets.length} 0 obj\n`));
    for (const piece of body) add(typeof piece === "string" ? encode(piece) : piece);
    add(encode("\nendobj\n"));
  };

  add(encode("%PDF-1.4\n"));
  object("<< /Type /Catalog /Pages 2 0 R >>");
  object("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  const tall = Math.round(595 * height / width);
  object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 ${tall}] /Resources << /XObject << /Card 4 0 R >> >> /Contents 5 0 R >>`);
  object(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, "\nendstream");
  const draw = `q 595 0 0 ${tall} 0 0 cm /Card Do Q`;
  object(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);

  const table = length;
  add(encode(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`));

  const file = new Uint8Array(length);
  let at = 0;
  for (const part of parts) { file.set(part, at); at += part.length; }
  return file;
}

/** A picture of the card exactly as the page shows it, with a margin for the flowers that reach past its edges. */
export async function cardElementPdf(card: HTMLElement, background: string): Promise<Blob> {
  const { toCanvas } = await import("html-to-image");
  const margin = 72;
  const { offsetWidth: width, offsetHeight: height } = card;
  const options = {
    width: width + margin * 2,
    height: height + margin * 2,
    pixelRatio: Math.min(3, 1600 / width),
    backgroundColor: background,
    // The download button is not part of the card.
    filter: (node: HTMLElement) => !node.dataset?.noExport,
    style: { margin: "0", width: `${width}px`, maxWidth: "none", boxShadow: "none", opacity: "1", transform: `translate(${margin}px, ${margin}px)` },
  };
  // Safari leaves out fonts and pictures on the first drawing.
  await toCanvas(card, options);
  return canvasPdf(await toCanvas(card, options));
}

async function canvasPdf(canvas: HTMLCanvasElement) {
  const image = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!image) throw new Error("This browser cannot make the card.");
  return new Blob([pdfFromJpeg(new Uint8Array(await image.arrayBuffer()), canvas.width, canvas.height)], { type: "application/pdf" });
}

const WIDTH = 1240;
const HEIGHT = 1754;

/** Draws the card with the site's own colours and fonts. Text shrinks until everything fits. */
export async function invitationPdf(card: CardText, look: CardLook): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot make the card.");
  const font = (size: number, family: string) => `${size}px ${family}`;
  // Web fonts must be ready before the canvas can use them.
  const words = [card.top, ...card.names, card.invite, card.date, card.venue, card.closing].join(" ");
  await Promise.all([look.heading, look.body].map((family) => document.fonts.load(font(48, family), words).catch(() => [])));

  const rows = [
    { text: card.top, size: 30, family: look.body, color: look.accent, gap: 40 },
    ...card.names.flatMap((name, index) => [
      ...(index ? [{ text: card.joiner, size: 54, family: look.heading, color: look.accent, gap: 6 }] : []),
      { text: name, size: 108, family: look.heading, color: look.text, gap: 6 },
    ]),
    { text: card.invite, size: 42, family: look.heading, color: look.text, gap: 60 },
    { text: card.date, size: 56, family: look.heading, color: look.text, gap: 60 },
    { text: card.time, size: 34, family: look.body, color: look.accent, gap: 16 },
    { text: card.venue, size: 62, family: look.heading, color: look.text, gap: 60 },
    { text: card.address, size: 30, family: look.body, color: look.text, gap: 16 },
    { text: card.closing, size: 40, family: look.heading, color: look.accent, gap: 70 },
  ].filter((row) => row.text);

  const layout = (scale: number) => rows.map((row) => {
    context.font = font(row.size * scale, row.family);
    const lines: string[] = [];
    for (const word of row.text.split(/\s+/)) {
      const longer = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
      if (lines.length && context.measureText(longer).width <= WIDTH - 260) lines[lines.length - 1] = longer;
      else lines.push(word);
    }
    const widest = Math.max(...lines.map((line) => context.measureText(line).width));
    return { ...row, lines, widest, size: row.size * scale, gap: row.gap * scale };
  });
  const tall = (laid: ReturnType<typeof layout>) => laid.reduce((sum, row) => sum + row.gap + row.lines.length * row.size * 1.25, 0);
  let scale = 1;
  let laid = layout(scale);
  while (scale > 0.4 && (tall(laid) > HEIGHT - 260 || laid.some((row) => row.widest > WIDTH - 200))) laid = layout(scale -= 0.05);

  context.fillStyle = look.background;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.strokeStyle = look.accent;
  context.lineWidth = 4;
  context.strokeRect(50, 50, WIDTH - 100, HEIGHT - 100);
  context.lineWidth = 1.5;
  context.strokeRect(70, 70, WIDTH - 140, HEIGHT - 140);
  context.textAlign = "center";
  context.textBaseline = "top";
  let y = (HEIGHT - tall(laid)) / 2;
  for (const row of laid) {
    y += row.gap;
    context.font = font(row.size, row.family);
    context.fillStyle = row.color;
    for (const line of row.lines) {
      context.fillText(line, WIDTH / 2, y);
      y += row.size * 1.25;
    }
  }

  return canvasPdf(canvas);
}
