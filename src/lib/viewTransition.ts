/**
 * Soft cross-fades between screens (library ↔ book), between light and
 * dark, and when a book is removed from the library, using the browser's
 * built-in View Transitions.
 *
 * The browser takes a picture of the screen before and after the change and
 * fades between the two on the graphics chip, so it costs no extra code and
 * stays smooth on older phones. Where it isn't supported (Chrome before 111,
 * older Safari) or "reduce motion" is on, the change simply happens at once.
 * The look of each fade is in index.css ("Screen changes").
 */
import { flushSync } from 'react-dom'

type Kind = 'screen' | 'theme' | 'list'

interface ViewTransitionDoc {
  startViewTransition?: (update: () => void) => { finished: Promise<void> }
}

export function canAnimate(win: Window = window): boolean {
  const doc = win.document as Document & ViewTransitionDoc
  return (
    typeof doc.startViewTransition === 'function' &&
    doc.visibilityState === 'visible' &&
    !win.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * Runs `update` (a React state change) inside a view transition.
 * flushSync makes React draw the new screen straight away, so the browser's
 * "after" picture really is the new screen.
 */
export function withViewTransition(
  kind: Kind,
  update: () => void,
  win: Window = window,
  /** Runs just before the "before" picture, only when animating. May return a tidy-up for afterwards. */
  prepare?: () => (() => void) | void,
) {
  if (!canAnimate(win)) {
    update()
    return
  }
  const doc = win.document as Document & ViewTransitionDoc
  const root = doc.documentElement
  root.dataset.transition = kind
  let tidy: (() => void) | void = undefined
  const finish = () => {
    if (root.dataset.transition === kind) delete root.dataset.transition
    tidy?.()
  }
  try {
    tidy = prepare?.()
    const transition = doc.startViewTransition!(() => flushSync(update))
    transition.finished.catch(() => {}).finally(finish)
  } catch {
    finish()
    update()
  }
}
