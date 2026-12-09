import { compare, hash } from "bcryptjs";
import { audit } from "@/lib/server/audit";
import { NextResponse } from "next/server";
import { z } from "zod";
import { revokeOtherSessions } from "@/lib/server/auth";
import { jsonError, readJson, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { allowFor } from "@/lib/server/rate-limit";
import { newPasswordSchema } from "@/lib/validations/auth";
import Admin from "@/models/Admin";

const schema = z.object({ currentPassword: z.string().min(1).max(200), newPassword: newPasswordSchema }).strict();

/** Changing the password signs out every other browser. */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = schema.safeParse(body.data);
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Check the passwords.", 400);
    if (!await allowFor("password", String(auth.admin._id), 5, 15 * 60_000)) return jsonError("Too many attempts. Try again later.", 429);
    if (parsed.data.currentPassword === parsed.data.newPassword) return jsonError("Choose a password you have not used here.", 400);

    await connectToDatabase();
    const admin = await Admin.findById(auth.admin._id).select("+password").lean<{ password: string }>();
    if (!admin || !await compare(parsed.data.currentPassword, admin.password)) {
      await audit({ action: "password_change", outcome: "failure", actor: `admin:${auth.admin._id}`, detail: "wrong current password" });
      return jsonError("The current password is not right.", 401);
    }
    await Admin.updateOne({ _id: auth.admin._id }, { password: await hash(parsed.data.newPassword, 12) });
    await revokeOtherSessions(String(auth.admin._id), auth.admin.sessionId);
    await audit({ action: "password_change", outcome: "success", actor: `admin:${auth.admin._id}` });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Changing the admin password failed:", error);
    return jsonError("Unable to change the password.", 500);
  }
}
