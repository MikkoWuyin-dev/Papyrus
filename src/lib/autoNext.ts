/**
 * Auto next chapter: scroll to the end of a chapter, and after a short
 * countdown the next chapter opens by itself.
 *
 * Analogy: a lift door. When you reach the end, the door starts closing
 * (3… 2… 1…). Step back (scroll up) or press "Stay here" and it stops.
 *
 * Two traps this guards against:
 * - A chapter opening already at its end (a short title page, or resuming
 *   near the bottom). That isn't you scrolling, so nothing should start.
 *   The countdown only arms after you've moved the page yourself, a moment
 *   after the chapter appeared.
 * - Pressing "Stay here" and then being pushed on anyway. Stay here
 *   disarms it until you scroll again.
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

export interface AutoNextOptions {
  /** Seconds to count down before opening the next chapter. */
  seconds?: number
  /** Scrolling within this many milliseconds of a chapter appearing doesn't count as you (the engine is still placing it). */
  settleMs?: number
  /** Called with the seconds left (3, 2, 1), or null when the countdown stops. */
  onCountdown: (secondsLeft: number | null) => void
  /** Open the next chapter. */
  onFire: () => void
  now?: () => number
}

export function createAutoNext({ seconds = 3, settleMs = 800, onCountdown, onFire, now = Date.now }: AutoNextOptions) {
  let enabled = false
  let hasNext = false
  let armed = false
  let shownAt = now()
  let lastTop: number | null = null
  let timer: ReturnType<typeof setInterval> | undefined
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

  return {
    /** Switch the feature on or off (from settings), and say whether there is a next chapter. */
    configure(options: { enabled: boolean; hasNext: boolean }) {
      enabled = options.enabled
      hasNext = options.hasNext
      if (!enabled || !hasNext) stop()
    },

    /** A new chapter is on screen: start over, unarmed. */
    chapterShown() {
      stop()
      armed = false
      lastTop = null
      shownAt = now()
    },

    /** The page scrolled. Call on every scroll event. */
    scrolled(position: ScrollPosition) {
      const moved = lastTop !== null && position.top !== lastTop
      lastTop = position.top
      if (moved && now() - shownAt > settleMs) armed = true

      if (enabled && hasNext && armed && isAtEnd(position)) start()
      else if (!isAtEnd(position)) stop()
    },

    /** "Stay here": stop, and don't start again until you scroll. */
    cancel() {
      stop()
      armed = false
    },

    destroy() {
      if (timer !== undefined) clearInterval(timer)
      timer = undefined
    },
  }
}

export type AutoNext = ReturnType<typeof createAutoNext>
