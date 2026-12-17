/**
 * How the installed app hands over from the phone's own splash screen to ours.
 *
 * When you open Papyrus from the home screen on Android, the phone first
 * shows a splash of its own: the app icon on a plain background, built from
 * manifest.webmanifest. Papyrus can't switch that off or draw on it. Chrome
 * takes it away at the first of two moments:
 *
 * - the page's first "visually non-empty" frame. Our loading screen is only a
 *   small logo and one word, too little for Chrome to count by itself, so for
 *   us this moment is when the browser has finished reading index.html, or
 * - the page's load event.
 *
 * A normal `<script type="module">` counts as part of reading index.html: the
 * browser doesn't call the page read until the app's whole bundle (about
 * 0.75 MB of code) has downloaded and run. On a phone that can take a few
 * seconds, and all that time the phone's static logo sat on screen, while our
 * flight played unseen behind it.
 *
 * So the build marks the bundle `async` (asyncEntry.ts, used by
 * vite.config.ts). The browser then finishes reading index.html as soon as
 * the page itself has arrived, the phone's logo goes, and our flight plays
 * while the code loads. The one catch: an async script can start before the
 * page is fully read or its styles have arrived, so main.tsx waits for both
 * with whenPageReady before drawing the app. That's the same order a normal
 * module script always had.
 */

/** The bit of a <link> element whenPageReady needs. */
interface StyleLink {
  sheet: unknown
  addEventListener(type: 'load' | 'error', listener: () => void, options?: { once?: boolean }): void
}

/** The bit of a document whenPageReady needs. */
export interface StartupDocument {
  readyState: DocumentReadyState
  addEventListener(type: 'DOMContentLoaded', listener: () => void, options?: { once?: boolean }): void
  querySelectorAll(selector: string): ArrayLike<StyleLink>
}

/**
 * Calls `start` once the whole page has been read and every stylesheet in it
 * has loaded (or failed to). A failed stylesheet doesn't stop the app: it
 * starts anyway, unstyled, rather than never.
 */
export function whenPageReady(start: () => void, doc: StartupDocument = document) {
  const afterStyles = () => {
    const pending = Array.from(doc.querySelectorAll('link[rel="stylesheet"]')).filter((link) => !link.sheet)
    let left = pending.length
    if (left === 0) return start()
    const one = () => {
      left -= 1
      if (left === 0) start()
    }
    for (const link of pending) {
      let done = false
      const once = () => {
        if (done) return
        done = true
        one()
      }
      link.addEventListener('load', once, { once: true })
      link.addEventListener('error', once, { once: true })
    }
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', afterStyles, { once: true })
  else afterStyles()
}
