/**
 * The loading screen ("Raise the standard" logo animation).
 *
 * It's drawn by index.html itself, so it shows while the app's code is still
 * downloading and starting. The screens call hideSplash() as soon as they
 * have something real to show: Home once your library is read, the Reader
 * once the book is open (or has failed to open). It never waits for its own
 * animation to finish: a quick start cuts it short with a fade.
 */

/** How long the fade-out takes. Matches the transition in index.html. */
const FADE_MS = 180
/** If a screen never says it's ready (a bug or a crash), get out of the way anyway. */
const FAILSAFE_MS = 15_000

let hidden = false

/** Fades the loading screen out and removes it. Safe to call any number of times. */
export function hideSplash(doc: Document = document) {
  if (hidden) return
  hidden = true
  const splash = doc.getElementById('splash')
  if (!splash) return
  splash.classList.add('pl-out')
  // Remove it after the fade. A timer rather than transitionend, because a
  // phone in power-saving mode may skip the transition and never fire it.
  setTimeout(() => splash.remove(), FADE_MS + 50)
}

/** Makes sure a stuck loading screen can never hide the app (or an error) for long. */
export function armSplashFailsafe(win: Window = window) {
  const bail = () => hideSplash(win.document)
  setTimeout(bail, FAILSAFE_MS)
  win.addEventListener('error', bail, { once: true })
  win.addEventListener('unhandledrejection', bail, { once: true })
}

/** For tests only. */
export function resetSplashForTests() {
  hidden = false
}
