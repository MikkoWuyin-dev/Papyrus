/**
 * Helpers for the book's table of contents (TOC).
 *
 * The engine gives us the TOC as a tree (parts > chapters > sections).
 * For a "jump to chapter 20" box we need a flat, numbered list instead,
 * like the numbered list on Novel Phoenix.
 */

/** The shape the engine uses for one TOC entry. */
export interface TocItem {
  href: string
  label: string
  subitems?: TocItem[]
}

export interface Chapter {
  /** 1-based position in the flat list. This is the number you type to jump. */
  number: number
  label: string
  /** Link inside the book, e.g. "Text/chapter3.xhtml#start". */
  href: string
  /** 0 for top-level entries, 1 for entries nested one level, and so on. */
  depth: number
}

/** Turn the TOC tree into a numbered list, in reading order. */
export function flattenToc(items: TocItem[]): Chapter[] {
  const out: Chapter[] = []
  const walk = (list: TocItem[], depth: number) => {
    for (const item of list) {
      out.push({
        number: out.length + 1,
        label: item.label.trim() || `Chapter ${out.length + 1}`,
        href: item.href,
        depth,
      })
      if (item.subitems?.length) walk(item.subitems, depth + 1)
    }
  }
  walk(items, 0)
  return out
}

/** "Text/ch1.xhtml#start" -> "Text/ch1.xhtml" */
export function stripFragment(href: string): string {
  const i = href.indexOf('#')
  return i === -1 ? href : href.slice(0, i)
}

/**
 * Find which file in the book's spine (its reading order) a TOC link
 * points to. Usually they match exactly, but some books write TOC links
 * relative to a different folder ("../Text/ch1.xhtml" vs "Text/ch1.xhtml"),
 * so we fall back to matching the end of the path.
 */
export function matchSpineHref(tocHref: string, spineHrefs: string[]): string | undefined {
  const target = safeDecode(stripFragment(tocHref))
  const decoded = spineHrefs.map(safeDecode)

  const exact = decoded.indexOf(target)
  if (exact !== -1) return spineHrefs[exact]

  const tail = target.replace(/^(\.\.\/|\.\/)+/, '')
  if (!tail) return undefined
  const byTail = decoded.findIndex((h) => h === tail || h.endsWith('/' + tail))
  return byTail === -1 ? undefined : spineHrefs[byTail]
}

/**
 * Which chapter are we in? Given each chapter's spine position and the
 * spine position being read now, pick the last chapter that starts at or
 * before it. If several chapters start in the same file, the first wins.
 */
export function chapterForSpineIndex(
  chapters: Chapter[],
  chapterSpineIndex: (chapter: Chapter) => number | undefined,
  currentSpineIndex: number,
): Chapter | undefined {
  let best: { chapter: Chapter; index: number } | undefined
  for (const chapter of chapters) {
    const index = chapterSpineIndex(chapter)
    if (index === undefined || index > currentSpineIndex) continue
    if (!best || index > best.index) best = { chapter, index }
  }
  return best?.chapter
}

/** Read the "go to chapter" box. Returns null if it isn't a valid number. */
export function parseChapterNumber(input: string, total: number): number | null {
  const trimmed = input.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const n = Number(trimmed)
  return n >= 1 && n <= total ? n : null
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
