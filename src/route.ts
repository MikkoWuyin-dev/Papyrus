/**
 * Two screens, so no router library yet: the part of the address after
 * "#" says where you are.
 *   #/            -> home
 *   #/read/<id>   -> reading the book with that id
 * Using the address means the phone's Back button and a page refresh both
 * do the right thing for free.
 */
import { useSyncExternalStore } from 'react'

export type Route = { name: 'home' } | { name: 'read'; bookId: string }

function parse(hash: string): Route {
  const match = /^#\/read\/([\w-]+)$/.exec(hash)
  return match ? { name: 'read', bookId: match[1] } : { name: 'home' }
}

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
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
