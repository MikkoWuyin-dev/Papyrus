/**
 * Small helpers for bookmarks: the words to show for each one, and the
 * order to list them in.
 *
 * A bookmark is a saved CFI (the engine's "GPS pin" for an exact spot) plus
 * a label. The pin alone means nothing to a person, so we also keep the
 * first few words at that spot: "…he said, and the Reaper laughed".
 */

/** The bits of a DOM Range we read. Kept small so tests can pass a plain object. */
export interface RangeStart {
  startContainer: { nodeType: number; textContent: string | null; parentElement?: { textContent: string | null } | null }
  startOffset: number
}

const TEXT_NODE = 3

/** Collapse runs of spaces and line breaks into single spaces. */
const tidy = (text: string) => text.replace(/\s+/g, ' ').trim()

/** Cut to `max` characters at a word boundary, adding "…" when cut. */
export function shorten(text: string, max = 90): string {
  const clean = tidy(text)
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  return (lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:]+$/, '') + '…'
}

/**
 * The words at a spot in the book. Starts from the beginning of the word the
 * spot falls in, and if that's only the tail of a paragraph, shows the whole
 * paragraph instead.
 */
export function excerptAt(range: RangeStart | undefined, max = 90): string {
  if (!range) return ''
  const node = range.startContainer
  const whole = node.textContent ?? ''
  if (node.nodeType !== TEXT_NODE) return shorten(whole, max)

  // Back up to the start of the word, so we never show half a word.
  let start = Math.min(Math.max(range.startOffset, 0), whole.length)
  while (start > 0 && !/\s/.test(whole[start - 1])) start--
  const fromSpot = tidy(whole.slice(start))

  if (fromSpot.length >= 25) return shorten(fromSpot, max)
  return shorten(node.parentElement?.textContent ?? fromSpot, max)
}

/** Sort bookmarks into reading order, using the engine's CFI comparison. */
export function inBookOrder<T extends { cfi: string; createdAt: number }>(
  bookmarks: readonly T[],
  compare: (a: string, b: string) => number,
): T[] {
  return [...bookmarks].sort((a, b) => {
    try {
      return compare(a.cfi, b.cfi) || a.createdAt - b.createdAt
    } catch {
      return a.createdAt - b.createdAt // a pin the engine can't read: fall back to when it was made
    }
  })
}

/** A fresh, random bookmark ID. */
export function newBookmarkId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `bm-${Date.now()}-${Math.random().toString(36).slice(2)}`
}
