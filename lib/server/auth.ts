import { createHash, randomBytes, randomUUID } from "node:crypto";
import { connection } from "next/server";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { connectToDatabase } from "@/lib/server/mongodb";
import Admin from "@/models/Admin";
import AdminSession from "@/models/AdminSession";
import { audit } from "@/lib/server/audit";

/**
 * Sign-in uses two cookies:
 *  - an access token (JWT, 15 minutes) that every request presents, and
 *  - a refresh token (random, rotated every use) that can only be sent to /api/auth.
 * Both point at a session record on the server, so signing out, "sign out everywhere"
 * and a changed password take effect at once, not when a token happens to expire.
 */
export const ACCESS_SECONDS = 15 * 60;
export const IDLE_SECONDS = 8 * 60 * 60;
export const ABSOLUTE_SECONDS = 7 * 24 * 60 * 60;
/** Two tabs may present the same refresh token at the same moment. Later than this it is treated as theft. */
const REUSE_GRACE_MS = 10_000;

// In production the __Host- / __Secure- prefixes make the browser reject these cookies unless they were set over HTTPS by this exact site.
const prefixed = process.env.NODE_ENV === "production";
export const ACCESS_COOKIE = prefixed ? "__Host-wedding_admin_access" : "wedding_admin_access";
export const REFRESH_COOKIE = prefixed ? "__Secure-wedding_admin_refresh" : "wedding_admin_refresh";

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

function getSessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 bytes.");
  }
  return new TextEncoder().encode(secret);
}

const secure = () => process.env.NODE_ENV === "production";

async function setAccessCookie(adminId: string, sessionId: string) {
  const token = await new SignJWT({ role: "admin", sid: sessionId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(adminId)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_SECONDS}s`)
    .sign(getSessionSecret());
  (await cookies()).set(ACCESS_COOKIE, token, { httpOnly: true, secure: secure(), sameSite: "lax", path: "/", maxAge: ACCESS_SECONDS });
}

async function setRefreshCookie(token: string, maxAge: number) {
  // Strict and limited to /api/auth: it is never sent with ordinary page or API requests.
  (await cookies()).set(REFRESH_COOKIE, token, { httpOnly: true, secure: secure(), sameSite: "strict", path: "/api/auth", maxAge });
}

export async function createAdminSession(adminId: string) {
  await connectToDatabase();
  const now = Date.now();
  const sessionId = randomUUID();
  const refresh = randomBytes(32).toString("base64url");
  await AdminSession.create({
    _id: sessionId,
    adminId,
    refreshHash: sha256(refresh),
    idleExpiresAt: new Date(now + IDLE_SECONDS * 1000),
    expiresAt: new Date(now + ABSOLUTE_SECONDS * 1000),
  });
  await setAccessCookie(adminId, sessionId);
  await setRefreshCookie(refresh, IDLE_SECONDS);
}

async function clearCookies() {
  const jar = await cookies();
  jar.delete(ACCESS_COOKIE);
  jar.set(REFRESH_COOKIE, "", { httpOnly: true, secure: secure(), sameSite: "strict", path: "/api/auth", maxAge: 0 });
}

/** Ends this browser's session on the server and clears its cookies. */
export async function clearAdminSession() {
  const jar = await cookies();
  const access = jar.get(ACCESS_COOKIE)?.value;
  const refresh = jar.get(REFRESH_COOKIE)?.value;
  try {
    await connectToDatabase();
    const sid = access ? await readSessionId(access, true) : null;
    if (sid) await AdminSession.deleteOne({ _id: sid });
    if (refresh) await AdminSession.deleteOne({ $or: [{ refreshHash: sha256(refresh) }, { previousRefreshHash: sha256(refresh) }] });
  } catch (error) {
    console.error("Ending the admin session failed:", error);
  }
  await clearCookies();
}

/** Signs the admin out of every browser, except the one given. */
export async function revokeOtherSessions(adminId: string, keepSessionId?: string) {
  await connectToDatabase();
  await AdminSession.deleteMany({ adminId, ...(keepSessionId ? { _id: { $ne: keepSessionId } } : {}) });
}

async function readSessionId(token: string, allowExpired = false) {
  try {
    const { payload } = await jwtVerify(token, getSessionSecret(), { algorithms: ["HS256"], ...(allowExpired ? { clockTolerance: ACCESS_SECONDS } : {}) });
    return payload.role === "admin" && typeof payload.sid === "string" ? payload.sid : null;
  } catch {
    return null;
  }
}

export async function getAuthenticatedAdmin() {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  // Checking the expiry reads the clock, so this must happen at request time.
  await connection();

  let subject: string;
  let sessionId: string;
  try {
    const { payload } = await jwtVerify(token, getSessionSecret(), { algorithms: ["HS256"] });
    if (payload.role !== "admin" || !payload.sub || typeof payload.sid !== "string") return null;
    subject = payload.sub;
    sessionId = payload.sid;
  } catch {
    return null;
  }

  await connectToDatabase();
  const now = new Date();
  // The session record is the real authority: a signed token alone is not enough.
  if (!await AdminSession.exists({ _id: sessionId, adminId: subject, expiresAt: { $gt: now }, idleExpiresAt: { $gt: now } })) return null;
  const admin = await Admin.findById(subject).select("name email totpEnabled").lean<{ _id: string; name: string; email: string; totpEnabled?: boolean }>();
  return admin ? { ...admin, sessionId } : null;
}

export async function hasRefreshCookie() {
  return Boolean((await cookies()).get(REFRESH_COOKIE)?.value);
}

/**
 * Swaps a valid refresh token for a new access token and a new refresh token.
 * An old refresh token used again after the grace period means it was copied: the whole session is ended.
 */
export async function refreshAdminSession(): Promise<boolean> {
  const jar = await cookies();
  const presented = jar.get(REFRESH_COOKIE)?.value;
  if (!presented || !/^[A-Za-z0-9_-]{43}$/.test(presented)) return false;
  await connectToDatabase();
  const hash = sha256(presented);
  const now = new Date();
  const fresh = randomBytes(32).toString("base64url");

  const rotated = await AdminSession.findOneAndUpdate(
    { refreshHash: hash, expiresAt: { $gt: now }, idleExpiresAt: { $gt: now } },
    { previousRefreshHash: hash, refreshHash: sha256(fresh), rotatedAt: now, idleExpiresAt: new Date(now.getTime() + IDLE_SECONDS * 1000) },
    { returnDocument: "after" },
  ).lean<{ _id: string; adminId: string; expiresAt: Date }>();
  if (rotated) {
    if (!await Admin.exists({ _id: rotated.adminId })) return false;
    await setAccessCookie(rotated.adminId, rotated._id);
    await setRefreshCookie(fresh, Math.max(1, Math.min(IDLE_SECONDS, Math.floor((rotated.expiresAt.getTime() - now.getTime()) / 1000))));
    return true;
  }

  const reused = await AdminSession.findOne({ previousRefreshHash: hash }).lean<{ _id: string; adminId: string; rotatedAt?: Date; expiresAt: Date; idleExpiresAt: Date }>();
  if (reused) {
    if (reused.rotatedAt && now.getTime() - reused.rotatedAt.getTime() <= REUSE_GRACE_MS && reused.expiresAt > now && reused.idleExpiresAt > now) {
      // A second tab that sent the same token a moment ago; the first reply already holds the new one.
      await setAccessCookie(reused.adminId, reused._id);
      return true;
    }
    await AdminSession.deleteOne({ _id: reused._id });
    await audit({ action: "session_reuse", outcome: "blocked", actor: `admin:${reused.adminId}`, detail: "old refresh token reused; session ended" });
  }
  return false;
}

export async function dropSessionCookies() {
  await clearCookies();
}
