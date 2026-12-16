/**
 * A still copy of the chapter on screen, to hold up while the engine swaps
 * chapters behind it (see lib/pageTurn.ts for the whole story).
 *
 * Browsers can't take a real screenshot of a page, so we rebuild one:
 * - each chapter page the engine shows lives in its own iframe; we write the
 *   same document into a fresh iframe of the same size, at the same spot;
 * - the end-of-chapter card is plain HTML, so we clone it at its spot too.
 * The copies go into a layer over the book, painted the page colour. It
 * stays invisible until the copied text has its fonts, so swapping the real
 * page for the copy changes nothing you can see.
 *
 * The copies can't run anything: the iframes are sandboxed without scripts
 * (like the engine's own), and the layer is `inert`, so taps go nowhere.
 */
import type { Curtain } from './pageTurn'

/** Longest we'll wait for the copy to be ready before giving up on it. */
const READY_TIMEOUT_MS = 400
/** How long the copy takes to fade away over the new chapter (matches index.css). */
const FADE_MS = 180

const timeout = (ms: number) => new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), ms))

/** Loads and waits for one copied page: its document, then its fonts. */
function copyReady(copy: HTMLIFrameElement): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    copy.addEventListener(
      'load',
      () => {
        const fonts = copy.contentDocument?.fonts
        if (!fonts) return resolve()
        fonts.ready.then(() => resolve(), reject)
      },
      { once: true },
    )
    copy.addEventListener('error', () => reject(new Error('copy failed to load')), { once: true })
  })
}

/**
 * The same document, as text the copy can load: doctype (if any) plus the
 * page. Some of the engine's styles (for pictures) are added straight to a
 * stylesheet in memory, not written into its <style> tag, so they'd be lost
 * in the text. We write each <style> tag's live rules back in first.
 */
function serialize(doc: Document): string {
  const clone = doc.documentElement.cloneNode(true) as HTMLElement
  const live = doc.documentElement.querySelectorAll('style')
  const copies = clone.querySelectorAll('style')
  live.forEach((style, i) => {
    const copy = copies[i]
    const rules = style.sheet?.cssRules
    if (!copy || !rules) return
    copy.textContent = Array.from(rules, (rule) => rule.cssText).join('\n')
  })
  const doctype = doc.doctype ? new XMLSerializer().serializeToString(doc.doctype) : ''
  return doctype + clone.outerHTML
}

/**
 * Copies what `host` (the reading area) shows of `scroller` (the engine's
 * scroll box). Resolves with a curtain that's ready to show, or null if no
 * faithful copy could be made in time.
 */
export async function snapshotChapter(host: HTMLElement, scroller: HTMLElement | undefined): Promise<Curtain | null> {
  if (!scroller) return null
  const area = host.getBoundingClientRect()
  if (area.width === 0 || area.height === 0) return null

  const layer = document.createElement('div')
  layer.className = 'turn-curtain'
  layer.setAttribute('aria-hidden', 'true')
  layer.inert = true

  /** Where something sits, measured from the reading area's top left corner. */
  const place = (el: HTMLElement, box: DOMRect) => {
    el.style.position = 'absolute'
    el.style.left = `${box.left - area.left}px`
    el.style.top = `${box.top - area.top}px`
    el.style.width = `${box.width}px`
    el.style.height = `${box.height}px`
    el.style.margin = '0'
  }
  const onScreen = (box: DOMRect) => box.height > 0 && box.bottom > area.top && box.top < area.bottom

  const waits: Promise<void>[] = []
  let pages = 0
  for (const frame of scroller.querySelectorAll('iframe')) {
    const box = frame.getBoundingClientRect()
    if (!onScreen(box)) continue
    const doc = frame.contentDocument
    if (!doc?.documentElement) return null // can't read it: no faithful copy
    const copy = document.createElement('iframe')
    copy.setAttribute('sandbox', 'allow-same-origin') // no scripts, like the engine's own pages
    copy.setAttribute('scrolling', 'no')
    copy.tabIndex = -1
    copy.style.border = '0'
    copy.style.overflow = 'hidden'
    place(copy, box)
    waits.push(copyReady(copy))
    copy.srcdoc = serialize(doc)
    layer.appendChild(copy)
    pages++
  }
  if (pages === 0) return null

  const card = scroller.querySelector<HTMLElement>('.chapter-end')
  if (card) {
    const box = card.getBoundingClientRect()
    if (onScreen(box)) {
      const copy = card.cloneNode(true) as HTMLElement
      place(copy, box)
      copy.style.height = 'auto'
      layer.appendChild(copy)
    }
  }

  // In the page, but invisible (visibility: hidden until shown), so the copies load.
  host.appendChild(layer)
  const result = await Promise.race([Promise.all(waits).then(() => 'ready' as const), timeout(READY_TIMEOUT_MS)]).catch(
    () => 'failed' as const,
  )
  if (result !== 'ready') {
    layer.remove()
    return null
  }

  return {
    show() {
      layer.dataset.shown = ''
    },
    async hide(fade) {
      if (fade) {
        layer.dataset.leaving = ''
        await new Promise((resolve) => setTimeout(resolve, FADE_MS))
      }
      layer.remove()
    },
    discard() {
      layer.remove()
    },
  }
}

/** Resolves once the engine's current chapter has its fonts (or after a short wait at most). */
export async function chapterSettled(documents: Document[]): Promise<void> {
  await Promise.race([Promise.all(documents.map((d) => d.fonts?.ready)), timeout(600)])
}
