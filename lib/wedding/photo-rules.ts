/** Photo limits shared by the upload field and the server. */
export const PHOTO_RULES = {
  types: ["image/jpeg", "image/png", "image/webp"],
  maxSourceBytes: 15 * 1024 * 1024, // the file you pick
  maxUploadBytes: 2 * 1024 * 1024, // after shrinking
  minSide: 300,
  maxPixels: 50_000_000,
  resizeTo: 1600,
} as const;

export const PHOTO_HINT = "JPG, PNG or WebP, up to 15 MB, at least 300 × 300 pixels.";

export function checkPhotoFile({ type, size }: { type: string; size: number }) {
  if (!(PHOTO_RULES.types as readonly string[]).includes(type)) {
    return "Choose a JPG, PNG or WebP photo. iPhone HEIC photos need converting to JPG first.";
  }
  if (size > PHOTO_RULES.maxSourceBytes) {
    return `This file is ${(size / 1024 / 1024).toFixed(1)} MB. The limit is 15 MB.`;
  }
  return "";
}

export function checkPhotoSize(width: number, height: number) {
  if (Math.min(width, height) < PHOTO_RULES.minSide) {
    return `This photo is ${width} × ${height} pixels and would look blurry. Use at least 300 × 300.`;
  }
  if (width * height > PHOTO_RULES.maxPixels) {
    return `This photo is ${width} × ${height} pixels, which is too large. Use one under 50 megapixels.`;
  }
  return "";
}
