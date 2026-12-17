import { describe, expect, it, vi } from 'vitest'
import {
  CARD_GAP,
  LIBRARY_STEPS,
  READER_STEPS,
  TOUR_KEY,
  availableSteps,
  createTourStore,
  padBox,
  parseSeen,
  placeCard,
} from './tour'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    data,
  }
}

describe('the steps', () => {
  it('stay short: five or fewer per part', () => {
    expect(LIBRARY_STEPS.length).toBeLessThanOrEqual(5)
    expect(READER_STEPS.length).toBeLessThanOrEqual(5)
  })

  it('have unique ids', () => {
    for (const steps of [LIBRARY_STEPS, READER_STEPS]) {
      expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length)
    }
  })

  it('drop optional steps whose control is not on screen, keep the rest', () => {
    const onScreen = new Set(['add-book', 'theme'])
    const ids = availableSteps(LIBRARY_STEPS, (t) => onScreen.has(t)).map((s) => s.id)
    expect(ids).toEqual(['welcome', 'add', 'theme'])
  })

  it('keep optional steps whose control is there', () => {
    const ids = availableSteps(LIBRARY_STEPS, () => true).map((s) => s.id)
    expect(ids).toEqual(['welcome', 'add', 'view', 'theme', 'install'])
  })

  it('open the reader menu only on the step about it', () => {
    expect(READER_STEPS.filter((s) => s.action === 'open-menu').map((s) => s.id)).toEqual(['menu'])
  })
})

describe('parseSeen', () => {
  it('reads a saved note', () => {
    expect(parseSeen('{"library":true,"reader":false}')).toEqual({ library: true, reader: false })
  })

  it('treats anything odd as not seen', () => {
    for (const junk of [null, undefined, '', 'yes', '[]', '{"library":"true"}', '42']) {
      expect(parseSeen(junk)).toEqual({ library: false, reader: false })
    }
  })
})

describe('tour store', () => {
  it('starts with nothing seen, and remembers each part', () => {
    const storage = memoryStorage()
    const store = createTourStore(storage)
    expect(store.get()).toEqual({ library: false, reader: false })
    store.markSeen('library')
    expect(store.get()).toEqual({ library: true, reader: false })
    expect(createTourStore(storage).get()).toEqual({ library: true, reader: false })
    expect(storage.data.has(TOUR_KEY)).toBe(true)
  })

  it('replay shows both parts again', () => {
    const store = createTourStore(memoryStorage({ [TOUR_KEY]: '{"library":true,"reader":true}' }))
    store.replay()
    expect(store.get()).toEqual({ library: false, reader: false })
  })

  it('tells listeners, but not for a part already seen', () => {
    const store = createTourStore(memoryStorage())
    const listener = vi.fn()
    store.subscribe(listener)
    store.markSeen('reader')
    store.markSeen('reader')
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('keeps working when storage is blocked', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    const store = createTourStore(blocked)
    expect(store.get()).toEqual({ library: false, reader: false })
    store.markSeen('library')
    expect(store.get().library).toBe(true)
  })
})

describe('placeCard', () => {
  const screen = 800

  it('centres the card when there is nothing to point at', () => {
    expect(placeCard(null, 200, screen)).toEqual({ top: 300, side: 'centre' })
  })

  it('puts the card below a control near the top (the library header)', () => {
    const target = { top: 20, left: 200, width: 100, height: 40 }
    expect(placeCard(target, 200, screen)).toEqual({ top: 60 + CARD_GAP, side: 'below' })
  })

  it('puts the card above a control near the bottom (the reader pill)', () => {
    const target = { top: 730, left: 100, width: 200, height: 52 }
    expect(placeCard(target, 200, screen)).toEqual({ top: 730 - CARD_GAP - 200, side: 'above' })
  })

  it('never lets the card run off the screen or under the notch', () => {
    const tall = { top: 100, left: 0, width: 300, height: 650 }
    const { top } = placeCard(tall, 200, screen, 44, 34)
    expect(top).toBeGreaterThanOrEqual(44 + CARD_GAP)
    expect(top + 200).toBeLessThanOrEqual(screen - 34 - CARD_GAP)
  })
})

describe('padBox', () => {
  it('grows the box on every side', () => {
    expect(padBox({ top: 10, left: 10, width: 20, height: 20 }, 5, 400)).toEqual({ top: 5, left: 5, width: 30, height: 30 })
  })

  it('stays inside the screen sideways', () => {
    const box = padBox({ top: 10, left: 0, width: 400, height: 20 }, 6, 400)
    expect(box.left).toBe(4)
    expect(box.left + box.width).toBe(396)
  })
})
