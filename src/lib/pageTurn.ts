/**
 * Changing chapter without a flash.
 *
 * Why it flashed: to open another chapter, the book engine first throws the
 * current chapter away, scrolls its box back to the top, and only then loads
 * the new one. For that moment the box held nothing but our end-of-chapter
 * card, so the text vanished and the card jumped to the top of the screen.
 *
 * The first fix (PR #20) faded the page out, swapped, and faded back in.
 * That hid the jumping card, but the dip to an empty page still read as a
 * faint flash on a phone.
 *
 * Now we hold up a still picture of the old chapter instead, like a stage
 * curtain painted to look exactly like the set behind it:
 *   1. copy what's on screen (lib/chapterSnapshot.ts) into a layer that
 *      sits over the book, and show it only once it looks identical;
 *   2. let the engine swap chapters behind it;
 *   3. wait until the new chapter is drawn, fonts and all;
 *   4. fade the copy away, so the old page dissolves into the new one.
 * At no point is the empty page visible. If a copy can't be made (an odd
 * book, an old browser), we fall back to the fade from PR #20.
 */

/** The still picture of the old chapter, made by lib/chapterSnapshot.ts. */
export interface Curtain {
  /** Put it on screen, over the book. */
  show(): void
  /** Take it away: fade it out first when `fade` is true. */
  hide(fade: boolean): Promise<void>
  /** Throw it away without ever showing it. */
  discard(): void
}

/** How to copy the page and tell when a chapter is drawn. Set once the book engine is running. */
export interface PageTurnHooks {
  /** Makes the curtain: a copy of what `area` shows now, ready to show. Null if it can't. */
  snapshot?: (area: HTMLElement) => Promise<Curtain | null>
  /** Resolves once the new chapter is fully drawn (its fonts have loaded). */
  settled?: () => Promise<void>
}

export interface PageTurnOptions extends PageTurnHooks {
  /** Without a curtain: how long the fade out takes, so the swap starts once the text is gone. */
  fadeOutMs?: number
  /** True when the phone asks for less motion: no fades. */
  reducedMotion?: () => boolean
  wait?: (ms: number) => Promise<void>
  /** Waits until the browser has drawn the page at least once more. */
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
 * Returns three things:
 * - `configure`: hand it the hooks above once the book engine is running;
 * - `attach`: give it the reading area (use it as the element's React `ref`);
 *   it gets `data-turning` while a chapter changes, which hides the real
 *   end-of-chapter card and the "previous chapter" pill (index.css), and
 *   `data-fading` when we fall back to fading the page.
 * - `turn(go)`: run `go` (which opens the new chapter) behind the curtain.
 *   If you tap again mid-turn, the newer tap wins: the older one doesn't
 *   open its chapter (if it hasn't started yet) and doesn't uncover the page
 *   early. The curtain already up stays up for the newer one.
 */
export function createPageTurn({
  fadeOutMs = FADE_OUT_MS,
  reducedMotion = prefersLessMotion,
  wait = sleep,
  nextFrame = frame,
  ...initialHooks
}: PageTurnOptions = {}) {
  let hooks: PageTurnHooks = initialHooks
  let latest = 0
  let area: HTMLElement | null = null
  /** The curtain on screen right now, if any. */
  let curtain: Curtain | null = null

  const attach = (element: HTMLElement | null) => {
    area = element
  }
  const configure = (next: PageTurnHooks) => {
    hooks = next
  }

  async function turn(go: () => Promise<unknown>): Promise<void> {
    const id = ++latest
    const box = area
    const { snapshot, settled } = hooks

    // 1. Copy the page, unless a curtain from an earlier tap is still up
    //    (then the page under it is mid-swap, and the curtain is what you see).
    if (!curtain && snapshot && box) {
      const copy = await snapshot(box).catch(() => null)
      if (id !== latest) {
        copy?.discard() // you tapped again meanwhile; that tap makes its own
        return
      }
      if (copy && !curtain) {
        curtain = copy
        copy.show()
      } else copy?.discard()
    }

    if (box) box.dataset.turning = ''
    if (!curtain) {
      // No copy: fall back to fading the page out before the swap.
      if (box) box.dataset.fading = ''
      if (!reducedMotion()) await wait(fadeOutMs)
      if (id !== latest) return // a newer turn is under way and will open its own chapter
    }

    // 2 and 3. Swap chapters out of sight, and wait until the new one is fully drawn.
    try {
      await go()
      if (id === latest && settled) await settled().catch(() => {})
    } finally {
      if (id === latest) {
        await nextFrame() // let the new chapter (and the jump to its top) be drawn first
        if (id === latest) {
          // 4. Uncover the new chapter.
          if (box) {
            delete box.dataset.turning
            delete box.dataset.fading
          }
          const up = curtain
          curtain = null
          if (up) await up.hide(!reducedMotion())
        }
      }
    }
  }

  return { attach, configure, turn }
}
