/** A guest who opens their link again within this time is the same visit (refreshes, switching tabs). */
export const VIEW_WINDOW_MS = 30 * 60_000;

/**
 * The update that records one open of an invitation link, as a MongoDB pipeline so a check and a
 * change happen in one step: the first open is remembered, and only a visit that starts after the
 * window adds to the count.
 */
export function viewUpdate(now: Date) {
  const cutoff = new Date(now.getTime() - VIEW_WINDOW_MS);
  const isRepeat = { $gt: [{ $ifNull: ["$lastViewedAt", new Date(0)] }, cutoff] };
  return [{
    $set: {
      viewCount: { $cond: [isRepeat, { $ifNull: ["$viewCount", 0] }, { $add: [{ $ifNull: ["$viewCount", 0] }, 1] }] },
      firstViewedAt: { $ifNull: ["$firstViewedAt", now] },
      lastViewedAt: { $cond: [isRepeat, "$lastViewedAt", now] },
    },
  }];
}
