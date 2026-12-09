import { redirect } from "next/navigation";
import { getAuthenticatedAdmin, hasRefreshCookie } from "@/lib/server/auth";

/** For admin pages: the signed-in admin, or a redirect. An expired access token is renewed through the refresh route, then the page loads again. */
export async function requireAdminPage(path: string) {
  const admin = await getAuthenticatedAdmin();
  if (admin) return admin;
  if (await hasRefreshCookie()) redirect(`/api/auth/refresh?next=${encodeURIComponent(path)}`);
  redirect("/admin/login");
}
