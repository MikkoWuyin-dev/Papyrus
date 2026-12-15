import { describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_LIBRARY_VIEW,
  LIBRARY_VIEW_KEY,
  createLibraryViewStore,
  sanitizeLibraryView,
  splitLibrary,
} from './libraryView'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    data,
  }
}

describe('sanitizeLibraryView', () => {
  it('keeps list and grid', () => {
    expect(sanitizeLibraryView('list')).toBe('list')
    expect(sanitizeLibraryView('grid')).toBe('grid')
  })

  it('falls back to the list for anything else', () => {
    expect(DEFAULT_LIBRARY_VIEW).toBe('list')
    for (const junk of [null, undefined, '', 'Grid', 'shelf', 3, {}]) {
      expect(sanitizeLibraryView(junk)).toBe('list')
    }
  })
})

describe('createLibraryViewStore', () => {
  it('starts on the list when nothing is saved', () => {
    expect(createLibraryViewStore(memoryStorage()).get()).toBe('list')
  })

  it('remembers the choice between visits', () => {
    const storage = memoryStorage()
    createLibraryViewStore(storage).set('grid')
    expect(storage.data.get(LIBRARY_VIEW_KEY)).toBe('grid')
    // A new visit: a fresh store reading the same storage.
    expect(createLibraryViewStore(storage).get()).toBe('grid')
  })

  it('ignores a broken saved value', () => {
    expect(createLibraryViewStore(memoryStorage({ [LIBRARY_VIEW_KEY]: 'tiles' })).get()).toBe('list')
  })

  it('tells subscribers about a change, and stops after unsubscribing', () => {
    const store = createLibraryViewStore(memoryStorage())
    const listener = vi.fn()
    const stop = store.subscribe(listener)
    store.set('grid')
    expect(listener).toHaveBeenCalledTimes(1)
    stop()
    store.set('list')
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('picks up a change made in another tab', () => {
    const storage = memoryStorage()
    const store = createLibraryViewStore(storage)
    expect(store.get()).toBe('list')
    storage.data.set(LIBRARY_VIEW_KEY, 'grid')
    store.reload()
    expect(store.get()).toBe('grid')
  })

  it('still switches when storage is blocked', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    const store = createLibraryViewStore(blocked)
    expect(store.get()).toBe('list')
    store.set('grid')
    expect(store.get()).toBe('grid')
  })

  it('works with no storage at all', () => {
    const store = createLibraryViewStore(undefined)
    store.set('grid')
    expect(store.get()).toBe('grid')
  })
})

describe('splitLibrary', () => {
  const opened = (id: string) => ({ id, position: { cfi: 'x' } })
  const fresh = (id: string) => ({ id, position: undefined })

  it('puts the most recent opened book on top and the rest below', () => {
    const { current, rest } = splitLibrary([opened('a'), opened('b'), fresh('c')])
    expect(current?.id).toBe('a')
    expect(rest.map((e) => e.id)).toEqual(['b', 'c'])
  })

  it('has no book on top when the newest one was never opened', () => {
    const { current, rest } = splitLibrary([fresh('a'), opened('b')])
    expect(current).toBeNull()
    expect(rest.map((e) => e.id)).toEqual(['a', 'b'])
  })

  it('handles one book and no books', () => {
    expect(splitLibrary([opened('a')])).toEqual({ current: opened('a'), rest: [] })
    expect(splitLibrary([])).toEqual({ current: null, rest: [] })
  })
})
