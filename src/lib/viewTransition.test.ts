import { describe, expect, it, vi } from 'vitest'
import { withViewTransition } from './viewTransition'

function fakeWindow({ supported = true, reduce = false, visible = true } = {}) {
  const dataset: Record<string, string> = {}
  const start = vi.fn((update: () => void) => {
    update()
    return { finished: Promise.resolve() }
  })
  const doc = {
    visibilityState: visible ? 'visible' : 'hidden',
    documentElement: { dataset },
    ...(supported ? { startViewTransition: start } : {}),
  }
  const win = { document: doc, matchMedia: () => ({ matches: reduce }) } as unknown as Window
  return { win, start, dataset }
}

describe('withViewTransition', () => {
  it('fades between screens where the browser can', async () => {
    const { win, start, dataset } = fakeWindow()
    const update = vi.fn()
    withViewTransition('screen', update, win)
    expect(start).toHaveBeenCalledOnce()
    expect(update).toHaveBeenCalledOnce()
    expect(dataset.transition).toBe('screen')
    await Promise.resolve()
    await new Promise((r) => setTimeout(r, 0))
    expect(dataset.transition).toBeUndefined()
  })

  it('just makes the change on older browsers', () => {
    const { win, dataset } = fakeWindow({ supported: false })
    const update = vi.fn()
    withViewTransition('theme', update, win)
    expect(update).toHaveBeenCalledOnce()
    expect(dataset.transition).toBeUndefined()
  })

  it('skips the fade when "reduce motion" is on', () => {
    const { win, start } = fakeWindow({ reduce: true })
    const update = vi.fn()
    withViewTransition('screen', update, win)
    expect(start).not.toHaveBeenCalled()
    expect(update).toHaveBeenCalledOnce()
  })

  it('skips the fade when the app is in the background', () => {
    const { win, start } = fakeWindow({ visible: false })
    withViewTransition('screen', vi.fn(), win)
    expect(start).not.toHaveBeenCalled()
  })

  it('runs the prepare step before the change and tidies up after', async () => {
    const { win } = fakeWindow()
    const order: string[] = []
    withViewTransition(
      'list',
      () => order.push('update'),
      win,
      () => {
        order.push('prepare')
        return () => order.push('tidy')
      },
    )
    await new Promise((r) => setTimeout(r, 0))
    expect(order).toEqual(['prepare', 'update', 'tidy'])
  })

  it('skips the prepare step when not animating', () => {
    const { win } = fakeWindow({ supported: false })
    const prepare = vi.fn()
    withViewTransition('list', vi.fn(), win, prepare)
    expect(prepare).not.toHaveBeenCalled()
  })
})
