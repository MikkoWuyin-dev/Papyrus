/**
 * Changing chapter without a flash.
 *
 * Why the old way flashed: to open another chapter, the book engine first
 * throws the current chapter away, scrolls its box back to the top, and only
 * then loads the new one. For that moment the box held nothing but our
 * end-of-chapter card, so the text vanished and the card jumped up to the top
 * of the screen until the new chapter arrived.
 *
 * Think of it like a stage between scenes: the lights dim, the set is swapped
 * in the dark, and the lights come back up. Here the reading area fades out
 * (`data-turning` on the page, styled in index.css), the engine swaps the
 * chapter while nothing shows, then the area fades back in on the new
 * chapter. With "reduce motion" on there is no fade, but the swap still
 * happens out of sight.
 */

export interface PageTurnOptions {
  /** How long the fade out takes, so the swap starts once the text is gone. */
  fadeOutMs?: number
  /** True when the phone asks for less motion: no waiting for a fade. */
  reducedMotion?: () => boolean
  wait?: (ms: number) => Promise<void>
  /** Waits until the browser has drawn the new chapter at least once. */
  nextFrame?: () => Promise<void>
}

export const FADE_OUT_MS = 120

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const frame = () =>
  new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => resolve())
    else setTimeout(resolve, 16)
  })
const prefersLessMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Returns two things:
 * - `attach`: give it the reading area (use it as the element's React `ref`);
 * - `turn(go)`: hide the reading area, run `go` (which opens the new
 *   chapter), then show it again. If you tap again mid-turn, the newer tap
 *   wins: the older one doesn't open its chapter (if it hasn't started yet)
 *   and doesn't bring the page back early.
 */
export function createPageTurn({
  fadeOutMs = FADE_OUT_MS,
  reducedMotion = prefersLessMotion,
  wait = sleep,
  nextFrame = frame,
}: PageTurnOptions = {}) {
  let latest = 0
  let area: HTMLElement | null = null

  const attach = (element: HTMLElement | null) => {
    area = element
  }

  async function turn(go: () => Promise<unknown>): Promise<void> {
    const id = ++latest
    const box = area
    if (box) box.dataset.turning = ''

    if (!reducedMotion()) await wait(fadeOutMs)
    if (id !== latest) return // a newer turn is under way and will open its own chapter

    try {
      await go()
    } finally {
      if (id === latest) {
        await nextFrame() // let the new chapter (and the jump to its top) be drawn first
        if (id === latest && box) delete box.dataset.turning
      }
    }
  }

  return { attach, turn }
}
