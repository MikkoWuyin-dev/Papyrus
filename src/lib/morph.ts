/**
 * The cover-to-page morph: opening a book, its cover in the library grows
 * into the reading page; going back, the page shrinks into the cover.
 *
 * It rides on the screen change in viewTransition.ts. For one screen change
 * the browser needs exactly one thing named "book" in the picture before and
 * one in the picture after; it then moves and resizes one into the other.
 * The reading screen always carries the class .book-page, and the cover of
 * the book being opened or closed carries .book-cover-morph. index.css gives
 * both the name "book", but only during a screen change, so nothing else
 * (like the light/dark fade) is affected.
 */

const COVER_CLASS = 'book-cover-morph'

let activeBookId: string | null = null

/** The book whose cover should take part in the next screen change, if any. */
export function morphBookId(): string | null {
  return activeBookId
}

/**
 * Called just before a screen change. Remembers which book is opening or
 * closing (so the library marks its cover when it draws), and marks that
 * cover now if the library is on screen.
 */
export function prepareMorph(bookId: string | null, doc: Document = document) {
  activeBookId = bookId
  for (const el of doc.querySelectorAll(`.${COVER_CLASS}`)) el.classList.remove(COVER_CLASS)
  if (!bookId) return
  for (const el of doc.querySelectorAll('[data-cover-id]')) {
    if ((el as HTMLElement).dataset.coverId === bookId) el.classList.add(COVER_CLASS)
  }
}

/** The class a cover carries when it's the one that morphs. */
export function coverMorphClass(bookId: string): string {
  return bookId === activeBookId ? COVER_CLASS : ''
}
