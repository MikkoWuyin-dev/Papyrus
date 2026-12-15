/**
 * Auto scroll: the page moves up by itself at a steady speed, like a
 * teleprompter, so you can read without touching the screen.
 *
 * How it works: on every screen refresh (about 60 times a second) we move
 * the chapter down by "speed × time since the last refresh". We keep our own
 * exact position as a decimal number, because browsers round scrollTop to
 * whole pixels: at slow speeds each step is less than a pixel, and rounding
 * alone would leave the page stuck.
 *
 * It stops:
 * - the moment you touch the page (Reader.tsx calls `pause('touch')`);
 * - when a menu or sheet opens;
 * - at the end of the chapter. If auto next chapter is on, the next chapter
 *   opens and scrolling carries on from its top (`chapterShown`).
 *
 * A chapter can grow after it first appears (a cover picture finishes
 * loading, a font arrives). Then "the end" we stopped at isn't the end any
 * more, so `resized` carries on scrolling.
 *
 * No React and no real screen here, so tests can drive it step by step.
 */

/** Speed levels 1 to 10, as pixels per second. Each level is about a third faster than the one before. */
export const SPEED_LEVELS = [6, 8, 11, 15, 20, 26, 34, 45, 60, 80] as const
export const MIN_SPEED = 1
export const MAX_SPEED = SPEED_LEVELS.length

export function pixelsPerSecond(level: number): number {
  const index = Math.min(MAX_SPEED, Math.max(MIN_SPEED, Math.round(level))) - 1
  return SPEED_LEVELS[index]
}

export type AutoScrollState = 'off' | 'running' | 'paused'
export type PauseReason = 'you' | 'touch' | 'menu' | 'end'

/** The scroll box, as far as auto scroll needs it. */
export interface Scrollable {
  scrollTop: number
  readonly scrollHeight: number
  readonly clientHeight: number
}

export interface AutoScrollOptions {
  getScroller: () => Scrollable | null | undefined
  /** Called whenever the state changes, with why it paused. */
  onState: (state: AutoScrollState, reason?: PauseReason) => void
  /** Screen-refresh scheduling. Defaults to the browser's requestAnimationFrame. */
  frame?: (callback: (time: number) => void) => number
  cancelFrame?: (handle: number) => void
}

export function createAutoScroller({
  getScroller,
  onState,
  frame = (cb) => requestAnimationFrame(cb),
  cancelFrame = (handle) => cancelAnimationFrame(handle),
}: AutoScrollOptions) {
  let state: AutoScrollState = 'off'
  let reason: PauseReason | undefined
  let speed = pixelsPerSecond(3)
  let handle: number | undefined
  let lastTime: number | undefined
  /** Our exact position, with fractions of a pixel. */
  let position = 0

  function setState(next: AutoScrollState, why?: PauseReason) {
    if (state === next && reason === why) return
    state = next
    reason = why
    onState(next, why)
  }

  function halt() {
    if (handle !== undefined) cancelFrame(handle)
    handle = undefined
    lastTime = undefined
  }

  function tick(time: number) {
    handle = undefined
    const scroller = getScroller()
    if (state !== 'running' || !scroller) return

    const max = scroller.scrollHeight - scroller.clientHeight
    // You (or a jump) moved the page since our last step: carry on from there.
    if (Math.abs(scroller.scrollTop - position) > 2) position = scroller.scrollTop

    if (lastTime !== undefined) {
      // Cap the step: after the tab was hidden, don't leap down the page.
      const seconds = Math.min((time - lastTime) / 1000, 0.1)
      position = Math.min(max, position + speed * seconds)
      scroller.scrollTop = position
    }
    lastTime = time

    if (position >= max - 1) {
      halt()
      setState('paused', 'end')
      return
    }
    handle = frame(tick)
  }

  function run() {
    const scroller = getScroller()
    if (!scroller) return
    position = scroller.scrollTop
    lastTime = undefined
    setState('running')
    if (handle === undefined) handle = frame(tick)
  }

  return {
    get state() {
      return state
    },
    get reason() {
      return reason
    },

    /** Start (or carry on). */
    start: run,

    pause(why: PauseReason = 'you') {
      if (state !== 'running') return
      halt()
      setState('paused', why)
    },

    /** Turn it off completely. */
    stop() {
      halt()
      setState('off')
    },

    /** Speed level 1 to 10. Takes effect straight away. */
    setSpeed(level: number) {
      speed = pixelsPerSecond(level)
    },

    /**
     * A new chapter is on screen. If we only stopped because the last one
     * ended, start again from the top of this one.
     */
    chapterShown() {
      if (state === 'paused' && reason === 'end') run()
      else if (state === 'running') {
        position = getScroller()?.scrollTop ?? 0
        lastTime = undefined
      }
    },

    /**
     * The chapter changed size. If we stopped because we'd reached the end,
     * and there's now more below, carry on.
     */
    resized() {
      if (state !== 'paused' || reason !== 'end') return
      const scroller = getScroller()
      if (!scroller) return
      const max = scroller.scrollHeight - scroller.clientHeight
      if (max - scroller.scrollTop > 1) run()
    },

    destroy() {
      halt()
    },
  }
}

export type AutoScroller = ReturnType<typeof createAutoScroller>
