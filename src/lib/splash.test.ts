import { afterEach, describe, expect, it, vi } from 'vitest'
import { hideSplash, LAND_MS, planExit, remainingMs, resetSplashForTests, type RunningAnimation } from './splash'

function fakeDoc() {
  const classes = new Set<string>()
  const splash = { classList: { add: (c: string) => classes.add(c) }, remove: vi.fn() }
  const doc = { getElementById: (id: string) => (id === 'splash' ? splash : null) } as unknown as Document
  return { doc, splash, classes }
}

/** An animation `end` ms long, `at` ms in. */
function anim(end: number, at: number): RunningAnimation {
  return { currentTime: at, playbackRate: 1, effect: { getComputedTiming: () => ({ endTime: end }) as ComputedEffectTiming } }
}

describe('hideSplash', () => {
  afterEach(() => {
    resetSplashForTests()
    vi.useRealTimers()
  })

  it('fades the loading screen, then removes it', () => {
    vi.useFakeTimers()
    const { doc, splash, classes } = fakeDoc()
    hideSplash(doc)
    vi.advanceTimersByTime(0)
    expect(classes.has('pl-out')).toBe(true)
    expect(splash.remove).not.toHaveBeenCalled()
    vi.advanceTimersByTime(300)
    expect(splash.remove).toHaveBeenCalledOnce()
  })

  it('only acts once, however many screens call it', () => {
    vi.useFakeTimers()
    const { doc, splash } = fakeDoc()
    hideSplash(doc)
    hideSplash(doc)
    vi.advanceTimersByTime(300)
    expect(splash.remove).toHaveBeenCalledOnce()
  })

  it('does nothing when there is no loading screen', () => {
    const doc = { getElementById: () => null } as unknown as Document
    expect(() => hideSplash(doc)).not.toThrow()
  })
})

describe('remainingMs', () => {
  it('counts what is left of a one-off animation', () => {
    expect(remainingMs(anim(1200, 500))).toBe(700)
    expect(remainingMs(anim(1200, 1500))).toBe(0)
  })
  it('treats a looping animation (the head bob) as finished', () => {
    expect(remainingMs(anim(Infinity, 500))).toBe(0)
  })
})

describe('planExit', () => {
  it('fades at once if the logo has not appeared yet', () => {
    expect(planExit('quick', false, [anim(1400, 100)])).toEqual({ waitMs: 0, speed: 1 })
  })
  it('fades at once once the bird has landed', () => {
    expect(planExit('quick', true, [])).toEqual({ waitMs: 0, speed: 1 })
  })
  it('lets the first open of a visit finish the flight at normal speed', () => {
    expect(planExit('full', true, [anim(1180, 400)])).toEqual({ waitMs: 780, speed: 1 })
  })
  it('never holds a full flight longer than 1.6 seconds', () => {
    expect(planExit('full', true, [anim(5000, 0)]).waitMs).toBe(1600)
  })
  it('speeds up a quick open mid-flight so it lands in a fifth of a second', () => {
    const plan = planExit('quick', true, [anim(1430, 430), anim(800, 430)])
    expect(plan.waitMs).toBe(LAND_MS)
    expect(plan.speed).toBe(1000 / LAND_MS)
  })
  it('does not speed up a landing that is nearly done', () => {
    expect(planExit('quick', true, [anim(1430, 1330)])).toEqual({ waitMs: 100, speed: 1 })
  })
})
