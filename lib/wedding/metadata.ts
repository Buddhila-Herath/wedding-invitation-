import { DEFAULT_WEDDING_CONTENT } from "@/lib/wedding/default-content";
import { connectToDatabase } from "@/lib/server/mongodb";
import Wedding from "@/models/Wedding";
import { PUBLIC_WEDDING } from "@/lib/server/home-wedding";
import { eventHeadline } from "@/lib/wedding/events";

export async function getWeddingMetadata(slug: string) {
  try {
    await connectToDatabase();
    const wedding = slug === "main"
      ? await Wedding.findById("primary").select("content eventType groomName brideName eventTitle hostName").lean()
      : await Wedding.findOne({ slug, ...PUBLIC_WEDDING }).select("content eventType groomName brideName eventTitle hostName").lean();
    if (!wedding) {
      return {
        title: DEFAULT_WEDDING_CONTENT.site.pageTitle,
        description: DEFAULT_WEDDING_CONTENT.site.pageDescription,
        shareImageUrl: "",
      };
    }

    const storedContent = isRecord(wedding.content) ? wedding.content : {};
    const site = isRecord(storedContent.site) ? storedContent.site : {};
    return {
      title: stringValue(site.pageTitle, eventHeadline(wedding)),
      description: stringValue(site.pageDescription, DEFAULT_WEDDING_CONTENT.site.pageDescription),
      shareImageUrl: stringValue(site.shareImageUrl, ""),
    };
  } catch (error) {
    console.error("Generating wedding page metadata failed:", error);
    return {
      title: DEFAULT_WEDDING_CONTENT.site.pageTitle,
      description: DEFAULT_WEDDING_CONTENT.site.pageDescription,
      shareImageUrl: "",
    };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown, fallback: string) {
  return typeof value === "string" ? value : fallback;
}
