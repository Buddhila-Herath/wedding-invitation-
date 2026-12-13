import Wedding from "@/models/Wedding";

/** Only these weddings may be seen by the public or by guests: no draft, unpaid or suspended site. Missing status = made before accounts existed. */
export const PUBLIC_WEDDING = { accessStatus: { $nin: ["draft", "payment_pending", "suspended"] } } as const;

/**
 * The wedding shown at "/": the one chosen in the admin, else the original "primary" record,
 * else the only wedding there is. With several and none chosen, nothing is exposed.
 */
export async function findHomeWedding() {
  const chosen = await Wedding.findOne({ showOnHome: true, ...PUBLIC_WEDDING }).lean() ?? await Wedding.findOne({ _id: "primary", ...PUBLIC_WEDDING }).lean();
  if (chosen) return chosen;
  const [only, another] = await Wedding.find(PUBLIC_WEDDING).limit(2).lean();
  return another ? null : only ?? null;
}
