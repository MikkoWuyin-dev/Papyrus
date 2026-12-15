/**
 * Temporary addresses for cover pictures (see components/BookCover.tsx),
 * kept per book while the app is open so a cover can be drawn at once.
 */
const coverUrls = new Map<string, { size: number; type: string; url: string }>()

/** The kept address for this book's cover picture, made the first time. */
export function coverUrl(id: string, image: Blob): string {
  const kept = coverUrls.get(id)
  if (kept && kept.size === image.size && kept.type === image.type) return kept.url
  if (kept) URL.revokeObjectURL(kept.url)
  const url = URL.createObjectURL(image)
  coverUrls.set(id, { size: image.size, type: image.type, url })
  return url
}

/** Releases a removed book's cover picture. */
export function forgetCover(id: string) {
  const kept = coverUrls.get(id)
  if (kept) URL.revokeObjectURL(kept.url)
  coverUrls.delete(id)
}
