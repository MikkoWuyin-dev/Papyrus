/**
 * How the library shows your books: as a list (cover, title, progress and a
 * Continue button on each row) or as a grid of covers.
 *
 * Analogy: a sticky note that says "list" or "grid". It's kept in
 * localStorage under its own name, apart from your reading settings, so
 * pressing Reset in the reading settings never changes how your library
 * looks. Anything unexpected on the note (old data, a typo) means "list".
 */
import { useSyncExternalStore } from 'react'

export type LibraryView = 'list' | 'grid'

export const LIBRARY_VIEWS: readonly LibraryView[] = ['list', 'grid']

/** List first: it shows where you are in every book at a glance. */
export const DEFAULT_LIBRARY_VIEW: LibraryView = 'list'

export const LIBRARY_VIEW_KEY = 'papyrus:library-view'

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>

export function sanitizeLibraryView(value: unknown): LibraryView {
  return LIBRARY_VIEWS.includes(value as LibraryView) ? (value as LibraryView) : DEFAULT_LIBRARY_VIEW
}

export function createLibraryViewStore(storage: KeyValueStorage | undefined, key = LIBRARY_VIEW_KEY) {
  let current: LibraryView | null = null
  const listeners = new Set<() => void>()

  function read(): LibraryView {
    try {
      return sanitizeLibraryView(storage?.getItem(key))
    } catch {
      return DEFAULT_LIBRARY_VIEW // storage blocked
    }
  }

  const get = (): LibraryView => (current ??= read())

  return {
    get,
    set(view: LibraryView) {
      current = sanitizeLibraryView(view)
      try {
        storage?.setItem(key, current)
      } catch {
        // Storage full or blocked (private mode): the choice still holds until the tab closes.
      }
      listeners.forEach((notify) => notify())
    },
    /** Re-read from storage (another tab changed it). */
    reload() {
      current = read()
      listeners.forEach((notify) => notify())
    },
    subscribe(onChange: () => void) {
      listeners.add(onChange)
      return () => {
        listeners.delete(onChange)
      }
    },
  }
}

/** The store the app uses. Tests make their own. */
export const libraryViewStore = createLibraryViewStore(typeof localStorage === 'undefined' ? undefined : localStorage)

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === LIBRARY_VIEW_KEY) libraryViewStore.reload()
  })
}

/** React hook: the current view, re-rendering whenever it changes. */
export function useLibraryView(): LibraryView {
  return useSyncExternalStore(libraryViewStore.subscribe, libraryViewStore.get)
}

/**
 * Splits the library (most recently opened first) into the book you're
 * reading now, shown large at the top, and the rest of your books. The
 * newest book only counts as "reading now" once you've opened it; until
 * then every book goes in the list or grid.
 */
export function splitLibrary<T extends { position?: unknown }>(entries: readonly T[]): { current: T | null; rest: T[] } {
  const [first, ...others] = entries
  if (first?.position) return { current: first, rest: others }
  return { current: null, rest: [...entries] }
}
