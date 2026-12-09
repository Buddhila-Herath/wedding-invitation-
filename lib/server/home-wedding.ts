import Wedding from "@/models/Wedding";

/**
 * The wedding shown at "/": the one chosen in the admin, else the original "primary" record,
 * else the only wedding there is. With several and none chosen, nothing is exposed.
 */
export async function findHomeWedding() {
  const chosen = await Wedding.findOne({ showOnHome: true }).lean() ?? await Wedding.findById("primary").lean();
  if (chosen) return chosen;
  const [only, another] = await Wedding.find().limit(2).lean();
  return another ? null : only ?? null;
}
