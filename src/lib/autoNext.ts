/**
 * Auto next chapter: scroll to the end of a chapter, and after a short
 * countdown the next chapter opens by itself.
 *
 * Analogy: a lift door. When you reach the end, the door starts closing
 * (3… 2… 1…). Step back (scroll up) or press "Stay here" and it stops.
 *
 * Traps this guards against:
 * - Resuming a book near the bottom of a long chapter. That isn't you
 *   scrolling, so nothing should start. The countdown only "arms" after
 *   you've moved the page yourself, a moment after the chapter appeared.
 * - Short chapters (a cover, a dedication) that fit on the screen. There's
 *   nothing to scroll, so the rule above would never arm. So a chapter that
 *   still fits once it has settled counts as "read to the end" and arms,
 *   but only if you got there by reading on (Next or auto next). Jumping
 *   there from the chapter list, a bookmark or reopening the book doesn't
 *   start anything.
 *   Auto scroll reaching the end arms it too (`arm`), because you switched
 *   auto scroll on: it's scrolling for you.
 * - Flicker at the very bottom. Starting needs you within a few pixels of
 *   the end; stopping needs you to scroll clearly back up (`stopMargin`).
 *   Without that gap, a pixel of wobble at the bottom (auto scroll creeping
 *   the last few pixels, the card changing height) would start and stop the
 *   countdown over and over, many times a second.
 * - Pressing "Stay here" and then being pushed on anyway. Stay here
 *   disarms it until you scroll again.
 *
 * Every countdown is the full 3 seconds with "Stay here" on screen, so a
 * run of short chapters goes by one at a time and you can always stop it.
 *
 * Pure logic with no React and no DOM, so the tests can drive it with
 * fake timers.
 */

export interface ScrollPosition {
  /** How far down the chapter you've scrolled, in pixels. */
  top: number
  /** Total height of the scrollable content. */
  height: number
  /** Height of the visible window. */
  view: number
}

/** True when you've scrolled to (within a few pixels of) the very end. */
export function isAtEnd({ top, height, view }: ScrollPosition, slack = 4): boolean {
  return height > 0 && top + view >= height - slack
}

/** True when the whole chapter fits on the screen, so there's nothing to scroll. */
export function fitsOnScreen({ height, view }: ScrollPosition, slack = 4): boolean {
  return height > 0 && view > 0 && height <= view + slack
}

export interface AutoNextOptions {
  /** Seconds to count down before opening the next chapter. */
  seconds?: number
  /** Scrolling within this many milliseconds of a chapter appearing doesn't count as you (the engine is still placing it). */
  settleMs?: number
  /** Once counting down, how far (in pixels) you must scroll back up from the end to stop it. */
  stopMargin?: number
  /** Called with the seconds left (3, 2, 1), or null when the countdown stops. */
  onCountdown: (secondsLeft: number | null) => void
  /** Open the next chapter. */
  onFire: () => void
  now?: () => number
}

export function createAutoNext({
  seconds = 3,
  settleMs = 800,
  stopMargin = 48,
  onCountdown,
  onFire,
  now = Date.now,
}: AutoNextOptions) {
  let enabled = false
  let hasNext = false
  let armed = false
  /** You pressed "Stay here": nothing arms by itself until you scroll. */
  let held = false
  /** You reached this chapter by reading on, so a short one may move on by itself. */
  let readOn = false
  let shownAt = now()
  let lastTop: number | null = null
  let last: ScrollPosition | null = null
  let timer: ReturnType<typeof setInterval> | undefined
  let settleTimer: ReturnType<typeof setTimeout> | undefined
  let left = 0

  function stop() {
    if (timer === undefined) return
    clearInterval(timer)
    timer = undefined
    onCountdown(null)
  }

  function start() {
    if (timer !== undefined) return
    left = seconds
    onCountdown(left)
    timer = setInterval(() => {
      left -= 1
      if (left > 0) {
        onCountdown(left)
        return
      }
      stop()
      armed = false
      onFire()
    }, 1000)
  }

  const settled = () => now() - shownAt >= settleMs

  /** Decide, from the latest position, whether to count down. */
  function evaluate() {
    const position = last
    if (!position) return
    if (!armed && !held && readOn && settled() && fitsOnScreen(position)) armed = true

    if (timer !== undefined) {
      // Already counting: only scrolling clearly back up stops it.
      if (position.top + position.view < position.height - stopMargin) stop()
      return
    }
    if (enabled && hasNext && armed && isAtEnd(position)) start()
  }

  function clearSettle() {
    if (settleTimer !== undefined) clearTimeout(settleTimer)
    settleTimer = undefined
  }

  return {
    /** Switch the feature on or off (from settings), and say whether there is a next chapter. */
    configure(options: { enabled: boolean; hasNext: boolean }) {
      enabled = options.enabled
      hasNext = options.hasNext
      if (!enabled || !hasNext) stop()
      else evaluate()
    },

    /**
     * A new chapter is on screen: start over, unarmed. Say `readOn` when you
     * got here by reading on (Next or auto next), not by jumping.
     */
    chapterShown(options: { readOn?: boolean } = {}) {
      stop()
      armed = false
      held = false
      readOn = options.readOn ?? false
      lastTop = null
      last = null
      shownAt = now()
      // A short chapter never sends a scroll event, so look again once it has settled.
      clearSettle()
      settleTimer = setTimeout(() => {
        settleTimer = undefined
        evaluate()
      }, settleMs)
    },

    /** The page scrolled or changed size. Call on every scroll event. */
    scrolled(position: ScrollPosition) {
      const moved = lastTop !== null && position.top !== lastTop
      lastTop = position.top
      last = position
      if (moved && settled()) {
        armed = true
        held = false
      }
      evaluate()
    },

    /** Auto scroll reached the end of the chapter: it was scrolling for you, so count that as you. */
    arm() {
      if (held) return
      armed = true
      evaluate()
    },

    /** "Stay here": stop, and don't start again until you scroll. */
    cancel() {
      stop()
      armed = false
      held = true
    },

    destroy() {
      if (timer !== undefined) clearInterval(timer)
      timer = undefined
      clearSettle()
    },
  }
}

export type AutoNext = ReturnType<typeof createAutoNext>
