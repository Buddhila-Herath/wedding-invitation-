/** The most one upload may be: hosting such as Vercel refuses request bodies over about 4.5 MB. */
export const MAX_RECEIPT_UPLOAD_BYTES = 4 * 1024 * 1024;

/**
 * Makes a phone photo of a slip small enough to upload, keeping the figures readable.
 * PDFs, and pictures that cannot be opened here, are sent as they are for the server to judge.
 */
export async function shrinkReceipt(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.size <= 1024 * 1024) return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  // JPEG has no transparency: without this a transparent screenshot would turn black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const small = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  return small && small.size < file.size ? small : file;
}
