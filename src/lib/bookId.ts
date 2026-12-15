/**
 * Give each book a stable ID made from its contents (a SHA-256 fingerprint).
 * The same file always gets the same ID, so opening it twice doesn't
 * create two copies, and your saved spot follows the book.
 */
export async function bookIdFor(data: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('')
}
