/**
 * Points the app's own fonts (Figtree for buttons and menus, Playfair for
 * headings, and the previews in the font picker) at the in-memory copies
 * from lib/fontCache.ts, the same copies the book already uses.
 *
 * Why: the app first asks for its fonts by their web address
 * (installAppFonts). The offline helper normally answers those requests,
 * but if it isn't in charge of the page yet (or misses one), a font the
 * page needs after the connection drops (a heading on the next screen, an
 * italic, an accented letter) fails and the browser shows a plain font
 * instead. Once the copies are in memory, nothing here needs the network.
 *
 * How: we add a second, identical set of font faces that read from memory.
 * When two faces match, the browser uses the one added last, so these win.
 * The faces already on screen are loaded before they're added, so the text
 * doesn't flicker when it switches over.
 */
import type { FontCache } from './fontCache'
import { FONT_FACES, type Face } from './fonts'

export interface AppFontOptions {
  cache: Pick<FontCache, 'hasCopy' | 'urlFor' | 'subscribe'>
  /** Adds one face that reads from `url`. `preload` = load it first (it's on screen). */
  addFace: (face: Face, url: string, preload: boolean) => Promise<void>
  /** Is this family and style showing on the page right now? */
  inUse: (face: Face) => boolean
  faces?: readonly Face[]
}

/** Keeps the app's fonts on the in-memory copies as they arrive. Returns a stop function. */
export function keepAppFontsOnCopies({ cache, addFace, inUse, faces = FONT_FACES }: AppFontOptions) {
  const added = new Set<Face>()
  const update = () => {
    for (const face of faces) {
      if (added.has(face) || !cache.hasCopy(face.file)) continue
      added.add(face)
      // If it fails, the web-address face is still there; try again with the next copies.
      addFace(face, cache.urlFor(face.file), inUse(face)).catch(() => added.delete(face))
    }
  }
  update()
  return cache.subscribe(update)
}

const bare = (family: string) => family.replace(/^["']|["']$/g, '')

/** The browser version of the options above. */
export function browserAppFonts(fonts: FontFaceSet = document.fonts): Omit<AppFontOptions, 'cache'> {
  return {
    inUse: (face) =>
      [...fonts].some(
        (f) => f.status === 'loaded' && bare(f.family) === face.family && f.style === face.style,
      ),
    addFace: async (face, url, preload) => {
      const copy = new FontFace(face.family, `url("${url}") format("woff2")`, {
        style: face.style,
        weight: face.weight,
        unicodeRange: face.range,
        display: 'swap',
      })
      if (preload) await copy.load()
      fonts.add(copy)
    },
  }
}
