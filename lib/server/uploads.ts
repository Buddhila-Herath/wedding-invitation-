import { randomBytes } from "node:crypto";
import { Types } from "mongoose";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { cleanImage } from "@/lib/server/clean-image";
import { detectAudioType, detectImageType } from "@/lib/server/image-type";
import { jsonError, readBodyLimited } from "@/lib/server/http";
import { MAX_MUSIC_BYTES } from "@/lib/wedding/music";
import { PHOTO_RULES } from "@/lib/wedding/photo-rules";
import Image from "@/models/Image";

/**
 * Guests open photos without signing in, so the address itself is the protection: all random, unlike a
 * normal database id, which is mostly the time and a counter.
 */
const secretId = () => new Types.ObjectId(randomBytes(12));

/** A wedding photo upload: checked from its own bytes and re-encoded. The caller has already checked who is asking. */
export async function savePhotoUpload(request: Request) {
  const upload = await readBodyLimited(request, PHOTO_RULES.maxUploadBytes);
  if (!upload) return jsonError("Choose a photo smaller than 2 MB.", 413);
  const contentType = detectImageType(upload);
  if (!contentType) return jsonError("Upload a JPG, PNG or WebP photo.", 415);
  const data = await cleanImage(upload, contentType);
  if (!data) return jsonError("That file could not be read as a photo.", 415);
  await connectToDatabase();
  const image = await Image.create({ _id: secretId(), data, contentType });
  return NextResponse.json({ success: true, data: { url: `/api/images/${image.id}` } }, { status: 201 });
}

/** A background song upload (MP3 or M4A). The caller has already checked who is asking. */
export async function saveAudioUpload(request: Request) {
  const data = await readBodyLimited(request, MAX_MUSIC_BYTES);
  if (!data) return jsonError("Choose a song smaller than 4 MB.", 413);
  const contentType = detectAudioType(data);
  if (!contentType) return jsonError("Upload an MP3 or M4A file.", 415);
  await connectToDatabase();
  const song = await Image.create({ _id: secretId(), data, contentType });
  return NextResponse.json({ success: true, data: { url: `/api/images/${song.id}` } }, { status: 201 });
}
