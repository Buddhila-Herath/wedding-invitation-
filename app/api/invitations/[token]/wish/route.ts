import { NextResponse } from "next/server";
import { plainText } from "@/lib/validations/plain-text";
import { z } from "zod";
import { connectToDatabase } from "@/lib/server/mongodb";
import { hashInvitationToken } from "@/lib/guests/token";
import { jsonError, readJson, safeWedding, verifySameOrigin } from "@/lib/server/http";
import { allowFor, allowRequest } from "@/lib/server/rate-limit";

import Guest from "@/models/Guest";
import Wedding from "@/models/Wedding";
import { PUBLIC_WEDDING } from "@/lib/server/home-wedding";
import Wish from "@/models/Wish";
import { notifyCouple } from "@/lib/server/notify";
import { guestDisplayName } from "@/lib/guests/greetings";
import { invalidMessage } from "@/lib/validations/plain-text";

const schema = z.object({ message: plainText(300).refine((value) => value.length > 0, "Write a message first") }).strict();

/** Only invited guests can write, one wish each; sending again replaces it. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const { token } = await params;
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return jsonError("Invitation not found.", 404);
    if (!await allowFor("wish", token, 10, 60 * 60_000) || !await allowRequest("wish", 60, 60 * 60_000)) return jsonError("Too many wishes. Try again later.", 429);
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = schema.safeParse(body.data);
    if (!parsed.success) return jsonError(invalidMessage(parsed.error, "Write a wish of up to 300 characters."), 400);

    await connectToDatabase();
    const guest = await Guest.findOne({ invitationTokenHash: hashInvitationToken(token), invitationStatus: "active" }).lean();
    if (!guest) return jsonError("Invitation not found.", 404);
    const weddingId = guest.weddingId ?? "primary";
    const wedding = safeWedding(await Wedding.findOne({ _id: weddingId, ...PUBLIC_WEDDING }).lean());
    if (!wedding?.content.wishes.enabled) return jsonError("Wishes are not open for this invitation.", 403);

    const name = guestDisplayName(guest);
    await Wish.findOneAndUpdate({ guestId: guest._id }, { weddingId, name, message: parsed.data.message }, { upsert: true, runValidators: true });
    const owner = await Wedding.findById(weddingId).select("coupleId").lean<{ coupleId?: string }>();
    await notifyCouple(owner?.coupleId, "wish.received", { name });
    return NextResponse.json({ success: true, data: { name, message: parsed.data.message } });
  } catch (error) {
    console.error("Saving a wish failed:", error);
    return jsonError("Unable to send your wish.", 500);
  }
}
