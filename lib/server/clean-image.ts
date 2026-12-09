import sharp from "sharp";

/**
 * Decodes and re-encodes an uploaded photo. This drops hidden data (GPS location, camera and
 * owner details, embedded scripts or archives), applies the camera's rotation, and rejects
 * files that only look like images. Returns null if the file cannot be decoded.
 */
export async function cleanImage(bytes: Buffer, type: string) {
  try {
    // limitInputPixels refuses "decompression bombs": tiny files that expand to enormous images.
    const image = sharp(bytes, { limitInputPixels: 50_000_000, failOn: "error" }).rotate();
    if (type === "image/jpeg") return await image.jpeg({ quality: 90 }).toBuffer();
    if (type === "image/png") return await image.png().toBuffer();
    if (type === "image/webp") return await image.webp({ quality: 90 }).toBuffer();
    return null;
  } catch {
    return null;
  }
}
