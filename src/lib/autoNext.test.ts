import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAutoNext, isAtEnd } from './autoNext'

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

  it('a new chapter resets it, so it never fires twice in a row by itself', () => {
    const auto = make()
    readToEnd(auto)
    vi.advanceTimersByTime(3000)
    expect(onFire).toHaveBeenCalledTimes(1)

    auto.chapterShown() // the next chapter opens at the top
    auto.scrolled({ top: 0, height: 500, view: 600 }) // short chapter: already at its end
    vi.advanceTimersByTime(5000)
    expect(onFire).toHaveBeenCalledTimes(1)
  })
})
