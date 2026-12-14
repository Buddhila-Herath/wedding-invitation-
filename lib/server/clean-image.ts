import sharp from "sharp";

/**
 * Decodes and re-encodes an uploaded photo. This drops hidden data (GPS location, camera and
 * owner details, embedded scripts or archives), applies the camera's rotation, and rejects
 * files that only look like images. It also shrinks large pictures, so a request that skips the
 * browser's own shrinking cannot store them full size. Returns null if the file cannot be decoded.
 */
export async function cleanImage(bytes: Buffer, type: string, { maxSide = 1600, quality = 80 } = {}) {
  try {
    // limitInputPixels refuses "decompression bombs": tiny files that expand to enormous images.
    const image = sharp(bytes, { limitInputPixels: 50_000_000, failOn: "error" }).rotate()
      .resize({ width: maxSide, height: maxSide, fit: "inside", withoutEnlargement: true });
    if (type === "image/jpeg") return await image.jpeg({ quality, mozjpeg: true }).toBuffer();
    if (type === "image/png") return await image.png({ compressionLevel: 9 }).toBuffer();
    if (type === "image/webp") return await image.webp({ quality }).toBuffer();
    return null;
  } catch {
    return null;
  }
}
