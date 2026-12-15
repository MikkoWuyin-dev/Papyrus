/**
 * Two screens, so no router library yet: the part of the address after
 * "#" says where you are.
 *   #/            -> home
 *   #/read/<id>   -> reading the book with that id
 * Using the address means the phone's Back button and a page refresh both
 * do the right thing for free.
 */
import { useSyncExternalStore } from 'react'
import { prepareMorph } from './lib/morph'
import { withViewTransition } from './lib/viewTransition'

export type Route = { name: 'home' } | { name: 'read'; bookId: string }

function parse(hash: string): Route {
  const match = /^#\/read\/([\w-]+)$/.exec(hash)
  return match ? { name: 'read', bookId: match[1] } : { name: 'home' }
}

/** The book being opened or closed by a move from `oldUrl` to the current address. */
export function movingBookId(oldUrl: string, newHash: string): string | null {
  const next = parse(newHash)
  if (next.name === 'read') return next.bookId
  let prevHash = ''
  try {
    prevHash = new URL(oldUrl).hash
  } catch {
    // no old address: nothing was open
  }
  const prev = parse(prevHash)
  return prev.name === 'read' ? prev.bookId : null
}

// Every move between screens (a tap, or the phone's Back button) cross-fades,
// and the book's cover grows into the page or shrinks back (lib/morph.ts).
const subscribe = (onChange: () => void) => {
  const onHashChange = (event: HashChangeEvent) => {
    prepareMorph(movingBookId(event.oldURL, window.location.hash))
    withViewTransition('screen', onChange)
  }
  window.addEventListener('hashchange', onHashChange)
  return () => window.removeEventListener('hashchange', onHashChange)
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  return parse(hash)
}

export function goHome() {
  window.location.hash = '#/'
}

export function openBook(bookId: string) {
  window.location.hash = `#/read/${bookId}`
}
