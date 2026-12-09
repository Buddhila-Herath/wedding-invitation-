import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import Admin from "@/models/Admin";
import AdminSession from "@/models/AdminSession";

export async function GET(request: Request) {
  void request.url;
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  await connectToDatabase();
  const admin = await Admin.findById(auth.admin._id).select("totpEnabled recoveryCodeHashes").lean<{ totpEnabled?: boolean; recoveryCodeHashes?: string[] }>();
  const sessions = await AdminSession.countDocuments({ adminId: auth.admin._id, expiresAt: { $gt: new Date() }, idleExpiresAt: { $gt: new Date() } });
  return NextResponse.json({ success: true, data: { email: auth.admin.email, totpEnabled: Boolean(admin?.totpEnabled), recoveryCodesLeft: admin?.recoveryCodeHashes?.length ?? 0, sessions } }, { headers: { "Cache-Control": "no-store" } });
}
