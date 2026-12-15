import { describe, expect, it } from 'vitest'
import { createAutoScroller, MAX_SPEED, pixelsPerSecond, SPEED_LEVELS, type AutoScrollState, type PauseReason } from './autoScroll'

/** A pretend scroll box that rounds scrollTop to whole pixels, like a browser. */
function fakeScroller(height = 2000, view = 600) {
  let top = 0
  return {
    get scrollTop() {
      return top
    },
    set scrollTop(value: number) {
      top = Math.round(Math.min(Math.max(value, 0), height - view))
    },
    scrollHeight: height,
    clientHeight: view,
  }
}

/** Screen refreshes we fire by hand. */
function fakeFrames() {
  const queue = new Map<number, (time: number) => void>()
  let next = 1
  let time = 0
  return {
    frame: (cb: (time: number) => void) => {
      queue.set(next, cb)
      return next++
    },
    cancelFrame: (handle: number) => void queue.delete(handle),
    /** Run `count` refreshes, `ms` apart. */
    run(count: number, ms = 16) {
      for (let i = 0; i < count; i++) {
        time += ms
        const callbacks = [...queue.values()]
        queue.clear()
        callbacks.forEach((cb) => cb(time))
      }
    },
    get pending() {
      return queue.size
    },
  }
}

function setup(scroller = fakeScroller()) {
  const frames = fakeFrames()
  const states: [AutoScrollState, PauseReason | undefined][] = []
  const auto = createAutoScroller({
    getScroller: () => scroller,
    onState: (s, r) => states.push([s, r]),
    frame: frames.frame,
    cancelFrame: frames.cancelFrame,
  })
  return { auto, frames, scroller, states }
}

describe('speed levels', () => {
  it('go from slow to fast, and out-of-range levels are kept in range', () => {
    expect(SPEED_LEVELS).toHaveLength(MAX_SPEED)
    for (let i = 1; i < SPEED_LEVELS.length; i++) expect(SPEED_LEVELS[i]).toBeGreaterThan(SPEED_LEVELS[i - 1])
    expect(pixelsPerSecond(0)).toBe(SPEED_LEVELS[0])
    expect(pixelsPerSecond(99)).toBe(SPEED_LEVELS[MAX_SPEED - 1])
  })
})

describe('auto scroll', () => {
  it('moves the page at the chosen speed', () => {
    const { auto, frames, scroller } = setup()
    auto.setSpeed(5) // 20 px a second
    auto.start()
    frames.run(1) // first refresh only sets the clock
    frames.run(10, 100) // one second
    expect(scroller.scrollTop).toBe(20)
  })

  it('still moves at the slowest speed, even though each step is under a pixel', () => {
    const { auto, frames, scroller } = setup()
    auto.setSpeed(1) // 6 px a second, about 0.1 px per refresh
    auto.start()
    frames.run(1 + 60) // one second at 60 refreshes a second
    expect(scroller.scrollTop).toBeGreaterThanOrEqual(5)
  })

  it('pauses when you touch the page and carries on from where you left it', () => {
    const { auto, frames, scroller, states } = setup()
    auto.start()
    frames.run(20, 50)
    auto.pause('touch')
    expect(auto.state).toBe('paused')
    expect(states.at(-1)).toEqual(['paused', 'touch'])
    expect(frames.pending).toBe(0)

    scroller.scrollTop = 500 // you dragged the page
    auto.start()
    frames.run(2, 50)
    expect(scroller.scrollTop).toBeGreaterThanOrEqual(500)
    expect(scroller.scrollTop).toBeLessThan(510)
  })

  it('follows you if you scroll while it runs', () => {
    const { auto, frames, scroller } = setup()
    auto.start()
    frames.run(5, 50)
    scroller.scrollTop = 900
    frames.run(2, 50)
    expect(scroller.scrollTop).toBeGreaterThanOrEqual(900)
  })

  it('stops at the end of the chapter', () => {
    const { auto, frames, scroller, states } = setup(fakeScroller(700, 600)) // only 100px to go
    auto.setSpeed(10) // 80 px a second
    auto.start()
    frames.run(40, 100)
    expect(scroller.scrollTop).toBe(100)
    expect(auto.state).toBe('paused')
    expect(states.at(-1)).toEqual(['paused', 'end'])
  })

  it('starts again on the next chapter only if it stopped because the chapter ended', () => {
    const { auto, frames } = setup(fakeScroller(700, 600))
    auto.start()
    frames.run(200, 100)
    expect(auto.reason).toBe('end')
    auto.chapterShown()
    expect(auto.state).toBe('running')

    auto.pause('touch')
    auto.chapterShown()
    expect(auto.state).toBe('paused') // you paused it: it stays paused
  })

  it("doesn't leap down the page after the tab was hidden", () => {
    const { auto, frames, scroller } = setup()
    auto.setSpeed(10)
    auto.start()
    frames.run(1)
    frames.run(1, 60_000) // a minute later
    expect(scroller.scrollTop).toBeLessThanOrEqual(8)
  })

  it('stop turns it off', () => {
    const { auto, frames, states } = setup()
    auto.start()
    auto.stop()
    expect(auto.state).toBe('off')
    expect(frames.pending).toBe(0)
    expect(states.at(-1)).toEqual(['off', undefined])
  })

  it('carries on if the chapter grows after it stopped at the end (a picture finished loading)', () => {
    let height = 600 // the cover's picture hasn't loaded: nothing to scroll
    let top = 0
    const scroller = {
      get scrollTop() {
        return top
      },
      set scrollTop(value: number) {
        top = Math.round(Math.min(Math.max(value, 0), height - 600))
      },
      get scrollHeight() {
        return height
      },
      clientHeight: 600,
    }
    const { auto, frames } = setup(scroller)
    auto.setSpeed(10) // 80 px a second
    auto.start()
    frames.run(2)
    expect(auto.reason).toBe('end')

    height = 900 // the picture arrived
    auto.resized()
    expect(auto.state).toBe('running')
    frames.run(100, 100)
    expect(scroller.scrollTop).toBe(300)
  })

  it("growing doesn't restart it if you paused it", () => {
    const { auto } = setup(fakeScroller(2000))
    auto.start()
    auto.pause('touch')
    auto.resized()
    expect(auto.state).toBe('paused')
  })
})
