/**
 * How far through the book are you?
 *
 * The exact answer needs the engine's "measuring tape": it walks the whole
 * book once and drops a marker every ~1,600 characters ("locations").
 * Then any spot can be turned into a percentage. Measuring takes a few
 * seconds on a big book, so until it's done we show an estimate based on
 * which chapter file you're in.
 */

/** How many characters apart the measuring markers are. Smaller = more precise, slower. */
export const LOCATION_CHARS = 1600

/**
 * The quick estimate: chapter files done, plus how far you've scrolled in
 * this one, out of all chapter files. Treats every file as the same length,
 * so it's rough, but it moves in the right direction.
 */
export function estimateProgress(spineIndex: number, spineCount: number, fractionThroughChapter = 0): number {
  if (spineCount <= 0 || spineIndex < 0) return 0
  return clamp01((spineIndex + clamp01(fractionThroughChapter)) / spineCount)
}

/** How far down the chapter you've scrolled, from 0 to 1. A chapter that fits on screen counts as read. */
export function scrollFraction(scrollTop: number, scrollHeight: number, clientHeight: number): number {
  const scrollable = scrollHeight - clientHeight
  if (scrollable <= 0) return 1
  return clamp01(scrollTop / scrollable)
}

/** 0.3449 -> "34%". Never shows 100% until you're really at the end. */
export function formatPercent(progress: number): string {
  const percent = clamp01(progress) * 100
  if (percent >= 100) return '100%'
  return `${Math.min(99, Math.floor(percent))}%`
}

export function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0
  return Math.min(1, Math.max(0, n))
}
