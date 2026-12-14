import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, requireAdmin } from "@/lib/server/http";
import { accountSearch, PAGE_SIZE, pageCount, pageOf, searchPattern } from "@/lib/server/listing";
import { eventTypeOf, organizerName } from "@/lib/wedding/events";
import CoupleAccount from "@/models/CoupleAccount";
import Wedding from "@/models/Wedding";

type Site = { _id: string; coupleId: string; accessStatus?: string; templateId?: string; slug?: string; eventType?: string; updatedAt?: Date };

/** Accounts with their invitation sites. Sites are found by their owner (coupleId), not the account's pointer. */
export async function GET(request: Request) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const params = new URL(request.url).searchParams;
    const page = pageOf(params);
    const search = searchPattern(params);
    const filter = search ? accountSearch(search) : {};
    await connectToDatabase();
    const [couples, total] = await Promise.all([
      CoupleAccount.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE)
        .select("groomName brideName organizerName email phone status weddingId createdAt").lean<{ _id: string; groomName?: string; brideName?: string; organizerName?: string; email: string; phone?: string; status: string; weddingId?: string; createdAt: Date }[]>(),
      CoupleAccount.countDocuments(filter),
    ]);
    const sites = await Wedding.find({ coupleId: { $in: couples.map((c) => c._id) } })
      .sort({ updatedAt: -1 })
      .select("coupleId accessStatus templateId slug eventType updatedAt").lean<Site[]>();
    const byOwner = new Map<string, Site[]>();
    for (const site of sites) byOwner.set(site.coupleId, [...(byOwner.get(site.coupleId) ?? []), site]);
    const view = (site: Site) => ({ id: site._id, slug: site.slug, templateId: site.templateId, eventType: eventTypeOf(site), accessStatus: site.accessStatus ?? "active" });
    return NextResponse.json({ success: true, data: {
      couples: couples.map((c) => {
        const owned = byOwner.get(c._id) ?? [];
        // The current site first: the one the account points at, else the newest.
        const current = owned.find((site) => site._id === c.weddingId) ?? owned[0];
        return { id: c._id, groomName: c.groomName ?? "", brideName: c.brideName ?? "", name: organizerName(c), email: c.email, phone: c.phone ?? "", status: c.status, createdAt: c.createdAt,
          wedding: current ? view(current) : null,
          sites: owned.map(view) };
      }),
      page, pageCount: pageCount(total),
    } });
  } catch (error) {
    console.error("Listing couples failed:", error);
    return jsonError("Unable to load couples.", 500);
  }
}
