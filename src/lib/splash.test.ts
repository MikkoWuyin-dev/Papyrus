import { afterEach, describe, expect, it, vi } from 'vitest'
import { hideSplash, resetSplashForTests } from './splash'

function fakeDoc() {
  const classes = new Set<string>()
  const splash = { classList: { add: (c: string) => classes.add(c) }, remove: vi.fn() }
  const doc = { getElementById: (id: string) => (id === 'splash' ? splash : null) } as unknown as Document
  return { doc, splash, classes }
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
