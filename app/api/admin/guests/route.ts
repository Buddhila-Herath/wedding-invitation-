import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { createInvitationToken, hashInvitationToken } from "@/lib/guests/token";
import { jsonError, readJson, requireAdmin, safeGuest, verifySameOrigin } from "@/lib/server/http";
import { guestInputSchema, guestSearchSchema } from "@/lib/validations/guest";
import { getAppUrl } from "@/lib/server/app-url";
import { emailEnabled, emailInvitation } from "@/lib/server/email";
import { whatsAppEnabled } from "@/lib/server/whatsapp";
import Guest from "@/models/Guest";
import Wedding from "@/models/Wedding";
import { guestWeddingFilter } from "@/lib/guests/scope";
import { invalidMessage } from "@/lib/validations/plain-text";

export async function GET(request: Request) {
  void request.url;
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;

    const query = guestSearchSchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams.entries()),
    );
    if (!query.success) return jsonError("Invalid guest search filters.", 400);

    await connectToDatabase();
    const filter: Record<string, unknown> = {
      ...guestWeddingFilter(query.data.weddingId),
    };
    const conditions: Record<string, unknown>[] = [];
    if (query.data.weddingId === "primary") {
      conditions.push(guestWeddingFilter(query.data.weddingId));
      delete filter.$or;
    }
    if (query.data.guestType) filter.guestType = query.data.guestType;
    if (query.data.invitationStatus) filter.invitationStatus = query.data.invitationStatus;
    if (query.data.rsvpStatus) {
      filter.rsvpStatus = query.data.rsvpStatus === "pending" ? { $in: ["pending", null] } : query.data.rsvpStatus;
    }
    if (query.data.search) {
      const escaped = query.data.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      conditions.push({ $or: [
        { primaryGuestName: { $regex: escaped, $options: "i" } },
        { secondaryGuestName: { $regex: escaped, $options: "i" } },
        { familyName: { $regex: escaped, $options: "i" } },
      ] });
    }
    if (conditions.length) filter.$and = conditions;

    const skip = (query.data.page - 1) * query.data.limit;
    const [guests, total, replies] = await Promise.all([
      Guest.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.data.limit)
        .lean(),
      Guest.countDocuments(filter),
      // Totals for the whole wedding, independent of search, filters and paging.
      Guest.aggregate<{ _id: string | null; invitations: number; people: number }>([
        { $match: { ...guestWeddingFilter(query.data.weddingId), invitationStatus: "active" } },
        { $group: { _id: "$rsvpStatus", invitations: { $sum: 1 }, people: { $sum: "$rsvpCount" } } },
      ]),
    ]);
    const stats = { invited: 0, attending: 0, declined: 0, pending: 0 };
    for (const reply of replies) {
      stats.invited += reply.invitations;
      if (reply._id === "accepted") stats.attending += reply.people;
      else if (reply._id === "declined") stats.declined += reply.invitations;
      else stats.pending += reply.invitations;
    }

    return NextResponse.json({
      success: true,
      data: { guests: guests.map((guest) => safeGuest(guest)), page: query.data.page, limit: query.data.limit, total, stats, emailEnabled: emailEnabled(), whatsAppEnabled: await whatsAppEnabled() },
    });
  } catch (error) {
    console.error("Listing guests failed:", error);
    return jsonError("Unable to retrieve guests.", 500);
  }
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;

    const body = await readJson(request);
    if (body.error) return body.error;
    if (typeof body.data !== "object" || body.data === null || Array.isArray(body.data)) {
      return jsonError("Guest information must be an object.", 400);
    }
    const { weddingId = "primary", ...guestData } = body.data as Record<string, unknown>;
    if (typeof weddingId !== "string" || weddingId.length > 80) return jsonError("Select a valid wedding site.", 400);
    const parsed = guestInputSchema.safeParse(guestData);
    if (!parsed.success) return jsonError(invalidMessage(parsed.error, "Guest information is invalid."), 400);

    await connectToDatabase();
    if (!await Wedding.exists({ _id: weddingId })) return jsonError("Wedding site not found.", 404);
    await Guest.init();
    const baseUrl = getAppUrl(request);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const token = createInvitationToken();
      try {
        const guest = await Guest.create({
          weddingId,
          ...parsed.data,
          invitationTokenHash: hashInvitationToken(token),
          invitationStatus: "active",
        });
        const invitationUrl = new URL(`/invite/${token}`, baseUrl).toString();
        const email = await emailInvitation(guest.toObject(), weddingId, invitationUrl);
        return NextResponse.json({
          success: true,
          data: { guest: safeGuest(guest.toObject()), invitationUrl, email },
        }, { status: 201 });
      } catch (error) {
        if (
          attempt < 2 &&
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === 11000
        ) continue;
        throw error;
      }
    }
    throw new Error("Could not create a unique invitation token.");
  } catch (error) {
    console.error("Creating guest failed:", error);
    return jsonError("Unable to create guest.", 500);
  }
}
