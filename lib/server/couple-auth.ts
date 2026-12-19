import { createHash, randomBytes, randomUUID } from "node:crypto";
import { connection } from "next/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { connectToDatabase } from "@/lib/server/mongodb";
import { audit } from "@/lib/server/audit";
import { jsonError } from "@/lib/server/http";
import CoupleAccount from "@/models/CoupleAccount";
import CoupleSession from "@/models/CoupleSession";
import Wedding from "@/models/Wedding";

/**
 * Couple sign-in works like the admin's (see auth.ts): a 15-minute access token plus a refresh
 * token that rotates on every use, both tied to a session record on the server.
 * The cookies have their own names and the JWT says role "couple", so a couple token can never act as an admin.
 */
const ACCESS_SECONDS = 15 * 60;
const IDLE_SECONDS = 7 * 24 * 60 * 60;
const ABSOLUTE_SECONDS = 30 * 24 * 60 * 60;
const REUSE_GRACE_MS = 10_000;

const prefixed = process.env.NODE_ENV === "production";
export const COUPLE_ACCESS_COOKIE = prefixed ? "__Host-wedding_couple_access" : "wedding_couple_access";
export const COUPLE_REFRESH_COOKIE = prefixed ? "__Secure-wedding_couple_refresh" : "wedding_couple_refresh";
const REFRESH_PATH = "/api/couple-auth";

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const secure = () => process.env.NODE_ENV === "production";

function getSessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error("SESSION_SECRET must contain at least 32 bytes.");
  return new TextEncoder().encode(secret);
}

async function setAccessCookie(coupleId: string, sessionId: string) {
  const token = await new SignJWT({ role: "couple", sid: sessionId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(coupleId)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_SECONDS}s`)
    .sign(getSessionSecret());
  (await cookies()).set(COUPLE_ACCESS_COOKIE, token, { httpOnly: true, secure: secure(), sameSite: "lax", path: "/", maxAge: ACCESS_SECONDS });
}

async function setRefreshCookie(token: string, maxAge: number) {
  (await cookies()).set(COUPLE_REFRESH_COOKIE, token, { httpOnly: true, secure: secure(), sameSite: "strict", path: REFRESH_PATH, maxAge });
}

export async function createCoupleSession(coupleId: string) {
  await connectToDatabase();
  const now = Date.now();
  const sessionId = randomUUID();
  const refresh = randomBytes(32).toString("base64url");
  await CoupleSession.create({
    _id: sessionId,
    coupleId,
    refreshHash: sha256(refresh),
    idleExpiresAt: new Date(now + IDLE_SECONDS * 1000),
    expiresAt: new Date(now + ABSOLUTE_SECONDS * 1000),
  });
  await setAccessCookie(coupleId, sessionId);
  await setRefreshCookie(refresh, IDLE_SECONDS);
}

async function clearCookies() {
  const jar = await cookies();
  jar.delete(COUPLE_ACCESS_COOKIE);
  jar.set(COUPLE_REFRESH_COOKIE, "", { httpOnly: true, secure: secure(), sameSite: "strict", path: REFRESH_PATH, maxAge: 0 });
}

async function readToken(token: string, allowExpired = false) {
  try {
    const { payload } = await jwtVerify(token, getSessionSecret(), { algorithms: ["HS256"], ...(allowExpired ? { clockTolerance: ACCESS_SECONDS } : {}) });
    if (payload.role !== "couple" || !payload.sub || typeof payload.sid !== "string") return null;
    return { coupleId: payload.sub, sessionId: payload.sid };
  } catch {
    return null;
  }
}

export async function clearCoupleSession() {
  const jar = await cookies();
  const access = jar.get(COUPLE_ACCESS_COOKIE)?.value;
  const refresh = jar.get(COUPLE_REFRESH_COOKIE)?.value;
  try {
    await connectToDatabase();
    const read = access ? await readToken(access, true) : null;
    if (read) await CoupleSession.deleteOne({ _id: read.sessionId });
    if (refresh) await CoupleSession.deleteOne({ $or: [{ refreshHash: sha256(refresh) }, { previousRefreshHash: sha256(refresh) }] });
  } catch (error) {
    console.error("Ending the couple session failed:", error);
  }
  await clearCookies();
}

/** groomName/brideName are empty for an account that signed up as an event organizer. */
export type CoupleUser = { _id: string; groomName?: string; brideName?: string; organizerName?: string; email: string; phone?: string; weddingId?: string; status: "active" | "blocked"; sessionId: string };

/** The signed-in couple, or null. Blocked accounts count as signed out. */
export async function getAuthenticatedCouple(): Promise<CoupleUser | null> {
  const token = (await cookies()).get(COUPLE_ACCESS_COOKIE)?.value;
  if (!token) return null;
  await connection();
  const read = await readToken(token);
  if (!read) return null;
  await connectToDatabase();
  const now = new Date();
  if (!await CoupleSession.exists({ _id: read.sessionId, coupleId: read.coupleId, expiresAt: { $gt: now }, idleExpiresAt: { $gt: now } })) return null;
  const couple = await CoupleAccount.findById(read.coupleId).select("groomName brideName organizerName email phone weddingId status").lean<Omit<CoupleUser, "sessionId">>();
  if (!couple || couple.status !== "active") return null;
  return { ...couple, sessionId: read.sessionId };
}

export async function hasCoupleRefreshCookie() {
  return Boolean((await cookies()).get(COUPLE_REFRESH_COOKIE)?.value);
}

/** Swaps a valid refresh token for new tokens. A reused old token ends the session. */
export async function refreshCoupleSession(): Promise<boolean> {
  const presented = (await cookies()).get(COUPLE_REFRESH_COOKIE)?.value;
  if (!presented || !/^[A-Za-z0-9_-]{43}$/.test(presented)) return false;
  await connectToDatabase();
  const hash = sha256(presented);
  const now = new Date();
  const fresh = randomBytes(32).toString("base64url");

  const rotated = await CoupleSession.findOneAndUpdate(
    { refreshHash: hash, expiresAt: { $gt: now }, idleExpiresAt: { $gt: now } },
    { previousRefreshHash: hash, refreshHash: sha256(fresh), rotatedAt: now, idleExpiresAt: new Date(now.getTime() + IDLE_SECONDS * 1000) },
    { returnDocument: "after" },
  ).lean<{ _id: string; coupleId: string; expiresAt: Date }>();
  if (rotated) {
    if (!await CoupleAccount.exists({ _id: rotated.coupleId, status: "active" })) return false;
    await setAccessCookie(rotated.coupleId, rotated._id);
    await setRefreshCookie(fresh, Math.max(1, Math.min(IDLE_SECONDS, Math.floor((rotated.expiresAt.getTime() - now.getTime()) / 1000))));
    return true;
  }

  const reused = await CoupleSession.findOne({ previousRefreshHash: hash }).lean<{ _id: string; coupleId: string; rotatedAt?: Date; expiresAt: Date; idleExpiresAt: Date }>();
  if (reused) {
    if (reused.rotatedAt && now.getTime() - reused.rotatedAt.getTime() <= REUSE_GRACE_MS && reused.expiresAt > now && reused.idleExpiresAt > now) {
      await setAccessCookie(reused.coupleId, reused._id);
      return true;
    }
    await CoupleSession.deleteOne({ _id: reused._id });
    await audit({ action: "session_reuse", outcome: "blocked", actor: `account:${reused.coupleId}`, detail: "old couple refresh token reused; session ended" });
  }
  return false;
}

export async function dropCoupleCookies() {
  await clearCookies();
}

export async function revokeCoupleSessions(coupleId: string) {
  await connectToDatabase();
  await CoupleSession.deleteMany({ coupleId });
}

/** For couple API routes: the signed-in couple, or a 401 response. */
export async function requireCouple() {
  const couple = await getAuthenticatedCouple();
  if (!couple) return { couple: null, error: jsonError("Please sign in.", 401) } as const;
  return { couple, error: null } as const;
}

type OwnedWedding = { _id: string; slug?: string; templateId?: string; eventType?: string; groomName?: string; brideName?: string; eventTitle?: string; hostName?: string; coupleId: string; accessStatus?: string; eventLabel?: string; quotedPrice?: number };

/**
 * For couple API routes that change their wedding: the couple's own wedding, but only once the
 * admin has approved their payment. The wedding is always looked up from the session, never from the request.
 */
export async function requireActiveCoupleWedding() {
  const auth = await requireCouple();
  if (auth.error) return { couple: null, wedding: null, error: auth.error } as const;
  const wedding = await findOwnedWedding(auth.couple);
  if (!wedding) return { couple: null, wedding: null, error: jsonError("Choose a template to start your invitation site.", 404) } as const;
  if ((wedding.accessStatus ?? "active") !== "active") return { couple: null, wedding: null, error: jsonError("Your site unlocks when the payment is approved.", 403) } as const;
  return { couple: auth.couple, wedding, error: null } as const;
}

const OWNED_FIELDS = "slug templateId eventType groomName brideName eventTitle hostName coupleId accessStatus eventLabel quotedPrice";

/**
 * The account's invitation site. Ownership is the site's own coupleId: the account's weddingId is only
 * a pointer to its current site, preferred when it still belongs to the account. With one site per
 * account today this is that site; a later "choose a site" switch only needs to change this function.
 */
export async function findOwnedWedding(couple: Pick<CoupleUser, "_id" | "weddingId">) {
  await connectToDatabase();
  if (couple.weddingId) {
    const current = await Wedding.findOne({ _id: couple.weddingId, coupleId: couple._id }).select(OWNED_FIELDS).lean<OwnedWedding>();
    if (current) return current;
  }
  return Wedding.findOne({ coupleId: couple._id }).sort({ updatedAt: -1 }).select(OWNED_FIELDS).lean<OwnedWedding>();
}

/** How many sites the account owns. */
export async function countOwnedWeddings(coupleId: string) {
  await connectToDatabase();
  return Wedding.countDocuments({ coupleId });
}

/**
 * For couple pages: the signed-in couple, or a redirect (renewing an expired token first). Most people who
 * arrive signed out are new, so they get "Create your account", which links to "Sign in".
 */
export async function requireCouplePage(path: string, customChoice?: string, templateId?: string) {
  const couple = await getAuthenticatedCouple();
  if (couple) return couple;
  if (await hasCoupleRefreshCookie()) redirect(`${REFRESH_PATH}/refresh?next=${encodeURIComponent(customChoice ? `${path}?path=${customChoice}` : path)}`);
  // "for" only names the choice in the sign-up page's tab title.
  // A template picked in the gallery (an id only) rides along, so it survives a new tab or blocked storage.
  const template = templateId && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(templateId) ? `&template=${templateId}` : "";
  redirect(`/couple/register?next=${encodeURIComponent(path)}${customChoice ? `&for=${customChoice}` : ""}${template}`);
}
