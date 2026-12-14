/**
 * Makes a song smaller in the browser before it is uploaded, as an MP3 that every phone can play.
 * Guests' browsers unpack it by themselves; there is nothing to decompress on the server.
 */
export const MAX_SONG_SOURCE_BYTES = 30 * 1024 * 1024;

/** Room left under the server's 4 MB limit. */
const TARGET_BYTES = 3.8 * 1024 * 1024;
const RATE = 44100;
const KBPS = [128, 96, 64] as const;

/** The best quality at which a song of this length fits, or 0 when it is too long even at the lowest. */
export const songBitrate = (seconds: number) => KBPS.find((kbps) => (seconds * kbps * 1000) / 8 <= TARGET_BYTES) ?? 0;

const toInt16 = (samples: Float32Array) => Int16Array.from(samples, (value) => Math.max(-1, Math.min(1, value)) * 0x7fff);

export async function compressSong(file: File, maxBytes: number): Promise<Blob> {
  // Small files are left alone: encoding again would only lose quality.
  if (file.size <= 1.5 * 1024 * 1024) return file;
  let audio: AudioBuffer;
  try {
    // An offline context decodes without playing anything, and resamples to 44.1 kHz.
    audio = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await file.arrayBuffer());
  } catch {
    if (file.size <= maxBytes) return file;
    throw new Error("This song could not be opened. Try an MP3 or M4A file.");
  }
  const kbps = songBitrate(audio.duration);
  if (!kbps) throw new Error("This song is too long. Choose one under 8 minutes.");

  const { Mp3Encoder } = await import("@breezystack/lamejs");
  const channels = Math.min(2, audio.numberOfChannels);
  const encoder = new Mp3Encoder(channels, RATE, kbps);
  const left = toInt16(audio.getChannelData(0));
  const right = channels === 2 ? toInt16(audio.getChannelData(1)) : undefined;
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const BLOCK = 1152;
  for (let at = 0; at < left.length; at += BLOCK) {
    const out = encoder.encodeBuffer(left.subarray(at, at + BLOCK), right?.subarray(at, at + BLOCK));
    if (out.length) parts.push(new Uint8Array(out));
    // Lets the page stay responsive while a long song is worked on.
    if (at % (BLOCK * 200) === 0) await new Promise((done) => setTimeout(done));
  }
  parts.push(new Uint8Array(encoder.flush()));
  const small = new Blob(parts, { type: "audio/mpeg" });
  return small.size < file.size || file.size > maxBytes ? small : file;
}
