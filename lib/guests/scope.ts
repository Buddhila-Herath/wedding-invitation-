export function guestWeddingFilter(weddingId: string): Record<string, unknown> {
  if (weddingId === "primary") {
    return { $or: [{ weddingId: "primary" }, { weddingId: { $exists: false } }] };
  }
  return { weddingId };
}

export function guestRecordFilter(id: string, weddingId: string): Record<string, unknown> {
  return { $and: [{ _id: id }, guestWeddingFilter(weddingId)] };
}
