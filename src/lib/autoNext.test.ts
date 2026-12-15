import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAutoNext, fitsOnScreen, isAtEnd } from './autoNext'

const END = { top: 900, height: 1500, view: 600 } // scrolled to the very bottom
const MIDDLE = { top: 400, height: 1500, view: 600 }

describe('isAtEnd', () => {
  it('is true only at the bottom, with a few pixels of slack', () => {
    expect(isAtEnd(END)).toBe(true)
    expect(isAtEnd({ ...END, top: 897 })).toBe(true)
    expect(isAtEnd({ ...END, top: 880 })).toBe(false)
    expect(isAtEnd({ top: 0, height: 0, view: 600 })).toBe(false) // nothing loaded yet
  })
})

describe('auto next chapter', () => {
  let clock = 0
  const now = () => clock
  let onCountdown: ReturnType<typeof vi.fn<(left: number | null) => void>>
  let onFire: ReturnType<typeof vi.fn<() => void>>

  beforeEach(() => {
    vi.useFakeTimers()
    clock = 0
    onCountdown = vi.fn()
    onFire = vi.fn()
  })
  afterEach(() => vi.useRealTimers())

  /** A chapter appears, then a second later you scroll from the middle to the end. */
  function readToEnd(auto: ReturnType<typeof createAutoNext>) {
    auto.chapterShown()
    clock += 1000
    auto.scrolled(MIDDLE)
    auto.scrolled(END)
  }

  function make(enabled = true, hasNext = true) {
    const auto = createAutoNext({ onCountdown, onFire, now })
    auto.configure({ enabled, hasNext })
    return auto
  }

  it('counts down 3, 2, 1 then opens the next chapter', () => {
    const auto = make()
    readToEnd(auto)
    expect(onCountdown).toHaveBeenLastCalledWith(3)
    vi.advanceTimersByTime(1000)
    expect(onCountdown).toHaveBeenLastCalledWith(2)
    vi.advanceTimersByTime(1000)
    expect(onCountdown).toHaveBeenLastCalledWith(1)
    expect(onFire).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(onFire).toHaveBeenCalledTimes(1)
    expect(onCountdown).toHaveBeenLastCalledWith(null)
  })

  it('does nothing when switched off', () => {
    const auto = make(false)
    readToEnd(auto)
    vi.advanceTimersByTime(5000)
    expect(onFire).not.toHaveBeenCalled()
    expect(onCountdown).not.toHaveBeenCalled()
  })

  it('does nothing on the last chapter', () => {
    const auto = make(true, false)
    readToEnd(auto)
    vi.advanceTimersByTime(5000)
    expect(onFire).not.toHaveBeenCalled()
  })

  it("doesn't start when a chapter opens already at its end (a short page, or resuming near the bottom)", () => {
    const auto = make()
    auto.chapterShown()
    auto.scrolled(END) // first report: no movement yet
    clock += 100
    auto.scrolled({ ...END, top: 899 }) // the engine nudging it, too soon to be you
    vi.advanceTimersByTime(5000)
    expect(onFire).not.toHaveBeenCalled()
  })

  it('stops when you scroll back up', () => {
    const auto = make()
    readToEnd(auto)
    vi.advanceTimersByTime(1000)
    auto.scrolled(MIDDLE)
    expect(onCountdown).toHaveBeenLastCalledWith(null)
    vi.advanceTimersByTime(5000)
    expect(onFire).not.toHaveBeenCalled()
  })

  it('"Stay here" stops it and keeps it stopped until you scroll again', () => {
    const auto = make()
    readToEnd(auto)
    auto.cancel()
    auto.scrolled(END) // same spot, no movement: stays put
    vi.advanceTimersByTime(5000)
    expect(onFire).not.toHaveBeenCalled()

    auto.scrolled(MIDDLE)
    auto.scrolled(END) // you scrolled down to the end again
    vi.advanceTimersByTime(3000)
    expect(onFire).toHaveBeenCalledTimes(1)
  })

  it('switching it off mid-countdown stops it', () => {
    const auto = make()
    readToEnd(auto)
    auto.configure({ enabled: false, hasNext: true })
    vi.advanceTimersByTime(5000)
    expect(onFire).not.toHaveBeenCalled()
  })

  it('a new chapter resets it: a short one waits a moment, then gives you a full countdown', () => {
    const auto = make()
    readToEnd(auto)
    vi.advanceTimersByTime(3000)
    expect(onFire).toHaveBeenCalledTimes(1)

    auto.chapterShown({ readOn: true }) // auto next opened the next chapter, at the top
    auto.scrolled({ top: 0, height: 500, view: 600 }) // short chapter: already at its end
    expect(onCountdown).toHaveBeenLastCalledWith(null) // no instant skip
    clock += 800
    vi.advanceTimersByTime(800) // settled: now it counts down, with "Stay here" showing
    expect(onCountdown).toHaveBeenLastCalledWith(3)
    vi.advanceTimersByTime(2999)
    expect(onFire).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(onFire).toHaveBeenCalledTimes(2)
  })
})

describe('auto next on short chapters', () => {
  let clock = 0
  const now = () => clock
  let onCountdown: ReturnType<typeof vi.fn<(left: number | null) => void>>
  let onFire: ReturnType<typeof vi.fn<() => void>>
  const SHORT = { top: 0, height: 580, view: 600 } // a cover page: nothing to scroll

  beforeEach(() => {
    vi.useFakeTimers()
    clock = 0
    onCountdown = vi.fn()
    onFire = vi.fn()
  })
  afterEach(() => vi.useRealTimers())

  function make() {
    const auto = createAutoNext({ onCountdown, onFire, now })
    auto.configure({ enabled: true, hasNext: true })
    return auto
  }
  /** Let `ms` pass on both the clock and the timers. */
  function wait(ms: number) {
    clock += ms
    vi.advanceTimersByTime(ms)
  }

  it('knows when a chapter fits on the screen', () => {
    expect(fitsOnScreen(SHORT)).toBe(true)
    expect(fitsOnScreen({ top: 0, height: 602, view: 600 })).toBe(true) // a couple of pixels over still fits
    expect(fitsOnScreen({ top: 0, height: 900, view: 600 })).toBe(false)
    expect(fitsOnScreen({ top: 0, height: 0, view: 600 })).toBe(false) // nothing loaded yet
  })

  it('a chapter that fits on the screen moves on by itself, with no scrolling', () => {
    const auto = make()
    auto.chapterShown({ readOn: true })
    auto.scrolled(SHORT)
    wait(800)
    expect(onCountdown).toHaveBeenLastCalledWith(3)
    wait(3000)
    expect(onFire).toHaveBeenCalledTimes(1)
  })

  it('a run of short chapters goes one at a time, each with a full countdown', () => {
    const auto = make()
    for (let chapter = 1; chapter <= 3; chapter++) {
      auto.chapterShown({ readOn: true })
      auto.scrolled(SHORT)
      wait(800 + 2999)
      expect(onFire).toHaveBeenCalledTimes(chapter - 1) // not yet
      wait(1)
      expect(onFire).toHaveBeenCalledTimes(chapter)
    }
  })

  it('"Stay here" on a short chapter holds, even when the page is measured again', () => {
    const auto = make()
    auto.chapterShown({ readOn: true })
    auto.scrolled(SHORT)
    wait(800)
    auto.cancel()
    auto.scrolled(SHORT) // e.g. a picture loaded and the page was re-measured
    auto.arm() // auto scroll can't push past it either
    wait(10_000)
    expect(onFire).not.toHaveBeenCalled()
  })

  it("a short chapter you jumped to (chapter list, bookmark, reopening the book) stays put", () => {
    const auto = make()
    auto.chapterShown() // not by reading on
    auto.scrolled(SHORT)
    wait(10_000)
    expect(onCountdown).not.toHaveBeenCalled()
    expect(onFire).not.toHaveBeenCalled()
  })

  it('stops if the chapter turns out longer once its picture loads', () => {
    const auto = make()
    auto.chapterShown({ readOn: true })
    auto.scrolled(SHORT)
    wait(800)
    expect(onCountdown).toHaveBeenLastCalledWith(3)
    auto.scrolled({ top: 0, height: 1400, view: 600 }) // the cover picture arrived
    expect(onCountdown).toHaveBeenLastCalledWith(null)
    wait(5000)
    expect(onFire).not.toHaveBeenCalled()
  })

  it('auto scroll reaching the end counts, even straight after the chapter opened', () => {
    const auto = make()
    auto.chapterShown()
    const end = { top: 40, height: 640, view: 600 } // only 40px to scroll
    auto.scrolled({ top: 0, height: 640, view: 600 })
    clock += 300
    auto.scrolled(end) // auto scroll got there in 300ms: too soon to count as you
    expect(onCountdown).not.toHaveBeenCalledWith(3)
    auto.arm() // auto scroll says: reached the end
    expect(onCountdown).toHaveBeenLastCalledWith(3)
    wait(3000)
    expect(onFire).toHaveBeenCalledTimes(1)
  })
})

describe('no flicker at the bottom', () => {
  let clock = 0
  const now = () => clock
  let onCountdown: ReturnType<typeof vi.fn<(left: number | null) => void>>
  let onFire: ReturnType<typeof vi.fn<() => void>>

  beforeEach(() => {
    vi.useFakeTimers()
    clock = 0
    onCountdown = vi.fn()
    onFire = vi.fn()
  })
  afterEach(() => vi.useRealTimers())

  it('a few pixels of wobble at the end never stops and restarts the countdown', () => {
    const auto = createAutoNext({ onCountdown, onFire, now })
    auto.configure({ enabled: true, hasNext: true })
    auto.chapterShown()
    clock += 1000
    auto.scrolled(MIDDLE)
    auto.scrolled(END)
    // Auto scroll creeping the last pixels while the card changes height.
    for (let i = 0; i < 30; i++) {
      auto.scrolled({ top: 900 + (i % 2), height: 1500 + (i % 2 ? 16 : 0), view: 600 })
    }
    expect(onCountdown.mock.calls).toEqual([[3]]) // started once, never stopped
    vi.advanceTimersByTime(3000)
    expect(onFire).toHaveBeenCalledTimes(1)
  })

  it('scrolling clearly back up still stops it', () => {
    const auto = createAutoNext({ onCountdown, onFire, now })
    auto.configure({ enabled: true, hasNext: true })
    auto.chapterShown()
    clock += 1000
    auto.scrolled(MIDDLE)
    auto.scrolled(END)
    auto.scrolled({ ...END, top: 840 }) // 60px up
    expect(onCountdown).toHaveBeenLastCalledWith(null)
  })
})
