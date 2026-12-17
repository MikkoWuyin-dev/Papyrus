/**
 * The first-run tour: a few spotlit tips the first time you open Papyrus,
 * and a few more the first time you open a book.
 *
 * Analogy: a friend walking you round a new flat. They point at one thing
 * at a time ("the light switch is here"), you can say "got it, I'll look
 * myself" at any point, and they don't give the same tour twice.
 *
 * This file holds the parts that aren't drawing:
 * - what each step says and what it points at (`LIBRARY_STEPS`, `READER_STEPS`),
 * - which parts you've already seen (`tourStore`, a note in localStorage),
 * - where the tip card goes so it never covers the thing it's about (`placeCard`),
 * - waiting for the loading screen to finish (`whenSplashGone`), so the tour
 *   never starts on top of the flying ibis.
 * components/Tour.tsx draws it.
 *
 * Steps point at things with `data-tour="..."` attributes on the real
 * controls, not at copies, so the tour always shows the app as it is.
 * A step whose control isn't on screen (no Install button on this phone,
 * no list/grid switch until you have two books) is skipped.
 */
import { useSyncExternalStore } from 'react'

export type TourPart = 'library' | 'reader'

export interface TourStep {
  id: string
  /** The `data-tour` value of the control to spotlight. No target: the card sits in the middle. */
  target?: string
  title: string
  body: string
  /** Leave the step out when its control isn't on screen. */
  optional?: boolean
  /** Something the screen does before showing this step (the reader opens its menu). */
  action?: 'open-menu'
}

export const LIBRARY_STEPS: readonly TourStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to Papyrus',
    body: 'A calm place to read your EPUBs. Your books stay on this device and still open when you’re offline.',
  },
  {
    id: 'add',
    target: 'add-book',
    title: 'Add a book',
    body: 'Pick a DRM-free EPUB file from your phone. It opens straight away, and your place is saved as you read.',
  },
  {
    id: 'view',
    target: 'library-view',
    optional: true,
    title: 'List or grid',
    body: 'See your books as a list with your progress, or as a grid of covers. Papyrus remembers your pick.',
  },
  {
    id: 'theme',
    target: 'theme',
    title: 'Light or dark',
    body: 'Switch themes here any time. The reader’s menu has the same switch.',
  },
  {
    id: 'install',
    target: 'install',
    optional: true,
    title: 'Keep it on your home screen',
    body: 'Install Papyrus to open it like an app, offline included.',
  },
]

export const READER_STEPS: readonly TourStep[] = [
  {
    id: 'contents',
    target: 'contents',
    title: 'Contents',
    body: 'Jump to any chapter from here.',
  },
  {
    id: 'menu-button',
    target: 'menu',
    title: 'The menu',
    body: 'Everything else lives behind this button. Tap it again, or tap the page, to close it.',
  },
  {
    id: 'menu',
    target: 'menu-panel',
    action: 'open-menu',
    title: 'Make it yours',
    body: 'Bookmark your spot, start auto scroll, or open Reading settings to change the font, text size and page colour.',
  },
  {
    id: 'next',
    title: 'One chapter at a time',
    body: 'Scroll down to read. Below the last line, a Next chapter card takes you on to the next one.',
  },
]

export const TOUR_STEPS: Record<TourPart, readonly TourStep[]> = {
  library: LIBRARY_STEPS,
  reader: READER_STEPS,
}

/** Keeps the steps whose control is on screen (and every step that doesn't need one). */
export function availableSteps(steps: readonly TourStep[], isOnScreen: (target: string) => boolean): TourStep[] {
  return steps.filter((step) => !step.optional || !step.target || isOnScreen(step.target))
}

// ---------------------------------------------------------------------------
// Which parts you've seen

export const TOUR_KEY = 'papyrus:tour'

export type TourSeen = Record<TourPart, boolean>

const NOTHING_SEEN: TourSeen = { library: false, reader: false }

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>

/** Reads the note. Anything odd in it (old data, a typo) means "not seen". */
export function parseSeen(raw: string | null | undefined): TourSeen {
  if (!raw) return NOTHING_SEEN
  try {
    const value = JSON.parse(raw) as Partial<Record<TourPart, unknown>>
    return { library: value?.library === true, reader: value?.reader === true }
  } catch {
    return NOTHING_SEEN
  }
}

export function createTourStore(storage: KeyValueStorage | undefined, key = TOUR_KEY) {
  let current: TourSeen | null = null
  const listeners = new Set<() => void>()

  function read(): TourSeen {
    try {
      return parseSeen(storage?.getItem(key))
    } catch {
      return NOTHING_SEEN // storage blocked
    }
  }

  function write(next: TourSeen) {
    current = next
    try {
      storage?.setItem(key, JSON.stringify(next))
    } catch {
      // Storage full or blocked (private mode): it still counts until the tab closes.
    }
    listeners.forEach((notify) => notify())
  }

  const get = (): TourSeen => (current ??= read())

  return {
    get,
    /** You finished or skipped a part: don't show it again. */
    markSeen(part: TourPart) {
      if (get()[part]) return
      write({ ...get(), [part]: true })
    },
    /** "Show the tour again": both parts show again, the next time you're on each screen. */
    replay() {
      write(NOTHING_SEEN)
    },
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
export const tourStore = createTourStore(typeof localStorage === 'undefined' ? undefined : localStorage)

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === TOUR_KEY) tourStore.reload()
  })
}

/** React hook: true once you've seen (or skipped) that part of the tour. */
export function useTourSeen(part: TourPart): boolean {
  return useSyncExternalStore(tourStore.subscribe, () => tourStore.get()[part])
}

// ---------------------------------------------------------------------------
// Where the card goes

export interface Box {
  top: number
  left: number
  width: number
  height: number
}

/** Room kept between the spotlight and the card, and between the card and the screen's edges. */
export const CARD_GAP = 14

/**
 * Puts the tip card above or below the spotlit control, whichever side has
 * more room, so it never covers the thing it's about. With nothing to point
 * at, the card sits in the middle. Returns the card's top edge in pixels.
 *
 * `safeTop` / `safeBottom` are the phone's notch and home bar.
 */
export function placeCard(
  target: Box | null,
  cardHeight: number,
  viewportHeight: number,
  safeTop = 0,
  safeBottom = 0,
): { top: number; side: 'above' | 'below' | 'centre' } {
  const minTop = safeTop + CARD_GAP
  const maxTop = Math.max(minTop, viewportHeight - safeBottom - CARD_GAP - cardHeight)
  const clamp = (top: number) => Math.min(maxTop, Math.max(minTop, top))

  if (!target) return { top: clamp((viewportHeight - cardHeight) / 2), side: 'centre' }

  const roomAbove = target.top - minTop
  const roomBelow = viewportHeight - safeBottom - (target.top + target.height)
  if (roomBelow >= roomAbove) {
    return { top: clamp(target.top + target.height + CARD_GAP), side: 'below' }
  }
  return { top: clamp(target.top - CARD_GAP - cardHeight), side: 'above' }
}

/** The spotlight is a little bigger than the control, so the ring doesn't touch it. */
export function padBox(box: Box, pad: number, viewportWidth: number): Box {
  const left = Math.max(4, box.left - pad)
  const right = Math.min(viewportWidth - 4, box.left + box.width + pad)
  return { top: box.top - pad, left, width: Math.max(0, right - left), height: box.height + pad * 2 }
}

// ---------------------------------------------------------------------------
// After the loading screen

/**
 * Resolves once the loading screen (index.html's #splash, see lib/splash.ts)
 * is gone, so the tour starts after the ibis has landed and the screen has
 * faded, never on top of it.
 */
export function whenSplashGone(doc: Document = document): Promise<void> {
  return new Promise((resolve) => {
    if (!doc.getElementById('splash')) return resolve()
    const observer = new MutationObserver(() => {
      if (doc.getElementById('splash')) return
      observer.disconnect()
      resolve()
    })
    observer.observe(doc.body, { childList: true })
  })
}
