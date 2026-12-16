import { describe, expect, it, vi } from 'vitest'
import { createPageTurn } from './pageTurn'

/** A stand-in for the page element: only `dataset` is used. */
const fakeBox = () => ({ dataset: {} as Record<string, string> }) as unknown as HTMLElement

/** A promise we resolve by hand, to hold a step open. */
function gate() {
  let open!: () => void
  const promise = new Promise<void>((resolve) => (open = resolve))
  return { promise, open }
}

describe('page turn', () => {
  it('hides the page, waits for the fade, opens the chapter, then shows the page', async () => {
    const box = fakeBox()
    const steps: string[] = []
    const fade = gate()
    const { attach, turn } = createPageTurn({
      reducedMotion: () => false,
      wait: async (ms) => {
        steps.push(`wait ${ms}`)
        await fade.promise
      },
      nextFrame: async () => {
        steps.push('frame')
      },
    })
    attach(box)

    const done = turn(async () => {
      steps.push(`open (hidden: ${'turning' in box.dataset})`)
    })
    expect('turning' in box.dataset).toBe(true) // hidden at once, before anything moves
    expect(steps).toEqual(['wait 120'])

    fade.open()
    await done
    expect(steps).toEqual(['wait 120', 'open (hidden: true)', 'frame'])
    expect('turning' in box.dataset).toBe(false)
  })

  it('skips the wait with reduce motion on, but still swaps out of sight', async () => {
    const box = fakeBox()
    const wait = vi.fn(async () => {})
    let hiddenDuringOpen = false
    const { attach, turn } = createPageTurn({ reducedMotion: () => true, wait, nextFrame: async () => {} })
    attach(box)
    await turn(async () => {
      hiddenDuringOpen = 'turning' in box.dataset
    })
    expect(wait).not.toHaveBeenCalled()
    expect(hiddenDuringOpen).toBe(true)
    expect('turning' in box.dataset).toBe(false)
  })

  it('shows the page again even when the chapter fails to open', async () => {
    const box = fakeBox()
    const { attach, turn } = createPageTurn({ reducedMotion: () => true, nextFrame: async () => {} })
    attach(box)
    await expect(turn(() => Promise.reject(new Error('no such chapter')))).rejects.toThrow('no such chapter')
    expect('turning' in box.dataset).toBe(false)
  })

  it('lets a second tap win: the first never opens and never shows the page early', async () => {
    const box = fakeBox()
    const fades = [gate(), gate()]
    let n = 0
    const opened: string[] = []
    const { attach, turn } = createPageTurn({
      reducedMotion: () => false,
      wait: () => fades[n++].promise,
      nextFrame: async () => {},
    })
    attach(box)

    const first = turn(async () => void opened.push('first'))
    const second = turn(async () => void opened.push('second'))
    fades[0].open()
    await first
    expect(opened).toEqual([])
    expect('turning' in box.dataset).toBe(true) // still hidden: the second turn is on its way

    fades[1].open()
    await second
    expect(opened).toEqual(['second'])
    expect('turning' in box.dataset).toBe(false)
  })

  it('leaves the page hidden while a newer turn is still opening its chapter', async () => {
    const box = fakeBox()
    const slow = gate()
    const { attach, turn } = createPageTurn({ reducedMotion: () => true, nextFrame: async () => {} })
    attach(box)

    const first = turn(() => slow.promise) // started opening, then you tapped again
    const second = turn(async () => {})
    await second
    expect('turning' in box.dataset).toBe(false)

    const third = turn(() => new Promise(() => {})) // a turn that is still going
    slow.open()
    await first // the old one finishing must not reveal the page under the third
    expect('turning' in box.dataset).toBe(true)
    void third
  })
})

/** A curtain that records what happens to it. */
function fakeCurtain(log: string[], name = 'curtain') {
  return {
    show: () => void log.push(`${name} up`),
    hide: async (fade: boolean) => void log.push(`${name} down${fade ? ' (fade)' : ''}`),
    discard: () => void log.push(`${name} discarded`),
  }
}

describe('page turn with a copy of the old page', () => {
  it('holds the copy up until the new chapter is drawn, then fades it away, with no fade out first', async () => {
    const box = fakeBox()
    const log: string[] = []
    const wait = vi.fn(async () => {})
    const { attach, configure, turn } = createPageTurn({
      reducedMotion: () => false,
      wait,
      nextFrame: async () => void log.push('frame'),
    })
    attach(box)
    configure({
      snapshot: async (area) => {
        log.push(`copied ${area === box ? 'the page' : 'something else'}`)
        return fakeCurtain(log)
      },
      settled: async () => void log.push('fonts ready'),
    })

    await turn(async () => void log.push(`open (card hidden: ${'turning' in box.dataset})`))
    expect(log).toEqual([
      'copied the page',
      'curtain up',
      'open (card hidden: true)',
      'fonts ready',
      'frame',
      'curtain down (fade)',
    ])
    expect(wait).not.toHaveBeenCalled() // the page never fades to empty
    expect('fading' in box.dataset).toBe(false)
    expect('turning' in box.dataset).toBe(false)
  })

  it('takes the copy down at once with reduce motion on', async () => {
    const log: string[] = []
    const { attach, configure, turn } = createPageTurn({ reducedMotion: () => true, nextFrame: async () => {} })
    attach(fakeBox())
    configure({ snapshot: async () => fakeCurtain(log) })
    await turn(async () => {})
    expect(log).toEqual(['curtain up', 'curtain down'])
  })

  it('falls back to the fade when no copy can be made', async () => {
    const box = fakeBox()
    let fadingDuringOpen = false
    const { attach, configure, turn } = createPageTurn({ reducedMotion: () => true, nextFrame: async () => {} })
    attach(box)
    configure({ snapshot: async () => null })
    await turn(async () => {
      fadingDuringOpen = 'fading' in box.dataset
    })
    expect(fadingDuringOpen).toBe(true)
    expect('fading' in box.dataset).toBe(false)
  })

  it('takes the copy down even when the chapter fails to open', async () => {
    const log: string[] = []
    const { attach, configure, turn } = createPageTurn({ reducedMotion: () => true, nextFrame: async () => {} })
    attach(fakeBox())
    configure({ snapshot: async () => fakeCurtain(log) })
    await expect(turn(() => Promise.reject(new Error('nope')))).rejects.toThrow('nope')
    expect(log).toEqual(['curtain up', 'curtain down'])
  })

  it('keeps one copy up across quick taps, and the last tap takes it down', async () => {
    const log: string[] = []
    let n = 0
    const slow = gate()
    const { attach, configure, turn } = createPageTurn({ reducedMotion: () => true, nextFrame: async () => {} })
    attach(fakeBox())
    configure({ snapshot: async () => fakeCurtain(log, `copy ${++n}`) })

    const first = turn(() => slow.promise) // still opening when you tap again
    await Promise.resolve()
    await Promise.resolve()
    const second = turn(async () => void log.push('second opened'))
    await second
    expect(log).toEqual(['copy 1 up', 'second opened', 'copy 1 down']) // no second copy of a half-swapped page
    slow.open()
    await first
    expect(log).toEqual(['copy 1 up', 'second opened', 'copy 1 down'])
  })

  it('throws away a copy made for a tap that a newer tap replaced', async () => {
    const log: string[] = []
    const copying = [gate(), gate()]
    let n = 0
    const { attach, configure, turn } = createPageTurn({ reducedMotion: () => true, nextFrame: async () => {} })
    attach(fakeBox())
    configure({
      snapshot: async () => {
        const i = n++
        await copying[i].promise
        return fakeCurtain(log, `copy ${i + 1}`)
      },
    })
    const opened: string[] = []
    const first = turn(async () => void opened.push('first'))
    const second = turn(async () => void opened.push('second'))
    copying[0].open()
    await first
    copying[1].open()
    await second
    expect(opened).toEqual(['second'])
    expect(log).toEqual(['copy 1 discarded', 'copy 2 up', 'copy 2 down'])
  })
})
