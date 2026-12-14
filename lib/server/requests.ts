import type { RequestView } from "@/lib/wedding/requests";

/** A stored request as its owner sees it; `admin` adds the internal note and links. */
export function requestView(record: Record<string, unknown>, currency: string, admin = false): RequestView {
  const view: RequestView = {
    id: String(record._id),
    kind: record.kind as RequestView["kind"],
    status: record.status as RequestView["status"],
    eventName: String(record.eventName),
    eventType: String(record.eventType),
    description: String(record.description),
    features: String(record.features ?? ""),
    style: String(record.style ?? ""),
    colours: String(record.colours ?? ""),
    links: (record.links as string[]) ?? [],
    extra: String(record.extra ?? ""),
    files: (record.files as string[]) ?? [],
    messages: ((record.messages as { from: "admin" | "user"; text: string; at: Date }[]) ?? []).map(({ from, text, at }) => ({ from, text, at: new Date(at).toISOString() })),
    quotedPrice: typeof record.quotedPrice === "number" ? record.quotedPrice : null,
    currency,
    assigned: Boolean(record.weddingId),
    createdAt: new Date(record.createdAt as Date).toISOString(),
  };
  if (admin) Object.assign(view, { adminNote: String(record.adminNote ?? ""), templateId: record.templateId, weddingId: record.weddingId });
  return view;
}
