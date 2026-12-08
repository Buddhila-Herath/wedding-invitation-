/** Decide the type from the file's own bytes, never from what the browser claims. */
export function detectImageType(bytes: Uint8Array) {
  const starts = (offset: number, ...signature: number[]) => signature.every((byte, index) => bytes[offset + index] === byte);
  if (starts(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0, 0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0, 0x52, 0x49, 0x46, 0x46) && starts(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  return null;
}

export function detectAudioType(bytes: Uint8Array) {
  const text = (offset: number, value: string) => [...value].every((char, index) => bytes[offset + index] === char.charCodeAt(0));
  if (text(0, "ID3") || (bytes[0] === 0xff && [0xfb, 0xf3, 0xf2].includes(bytes[1]))) return "audio/mpeg";
  if (text(4, "ftypM4A") || text(4, "ftypmp4") || text(4, "ftypisom")) return "audio/mp4";
  return null;
}
