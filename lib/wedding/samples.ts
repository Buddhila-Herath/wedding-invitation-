/** Sample pictures for template previews and gallery cards: each category has its own drawn set. */
const WEDDING = [1, 2, 3, 4, 5].map((n) => `/images/sample-${n}.jpg`);

export function samplePhotos(category: string | undefined) {
  if (!category || category === "wedding") return WEDDING;
  return [1, 2, 3, 4, 5].map((n) => `/images/samples/${category}-${n}.jpg`);
}
