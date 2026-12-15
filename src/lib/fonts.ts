/**
 * The fonts that ship with Papyrus. The files live in public/fonts/ with
 * their licences (all SIL Open Font License, free to bundle):
 *
 * - Figtree: the app's interface font (buttons, menus, settings).
 * - Playfair Display: headings (the Papyrus title, book titles).
 * - Literata and Atkinson Hyperlegible: extra reading fonts.
 *
 * All four are also reading font choices. The service worker keeps a copy
 * of every file in public/fonts/, so they all work offline.
 *
 * Why build @font-face rules in code instead of a CSS file? The book is
 * shown inside an iframe, which is a separate little web page: fonts loaded
 * by our app aren't visible in there. So we hand the same rules to both the
 * app (for the font picker) and the book's iframe (for the text).
 *
 * Browsers only download a font file when some text actually uses it, so
 * these cost nothing until you pick the font.
 */

// The same split Google Fonts uses: basic Latin, then accented "Latin Extended" letters.
const LATIN =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
const LATIN_EXT =
  'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'

export interface Face {
  family: string
  file: string
  style: 'normal' | 'italic'
  /** One weight, or "200 900" for a variable font that covers a range. */
  weight: string
  range: string
}

const FACES: Face[] = []
/** Every @font-face we ship: family, file, style, weights and letters covered. */
export const FONT_FACES: readonly Face[] = FACES
// Variable fonts: one file per style covers every weight in the range.
const VARIABLE = [
  { family: 'Papyrus Literata', name: 'literata', weight: '200 900' },
  { family: 'Papyrus Figtree', name: 'figtree', weight: '300 900' },
  { family: 'Papyrus Playfair', name: 'playfair-display', weight: '400 900' },
]
for (const style of ['normal', 'italic'] as const) {
  for (const { family, name, weight } of VARIABLE) {
    FACES.push(
      { family, file: `${name}-latin-wght-${style}.woff2`, style, weight, range: LATIN },
      { family, file: `${name}-latin-ext-wght-${style}.woff2`, style, weight, range: LATIN_EXT },
    )
  }
  for (const weight of ['400', '700']) {
    FACES.push(
      { family: 'Papyrus Atkinson', file: `atkinson-hyperlegible-latin-${weight}-${style}.woff2`, style, weight, range: LATIN },
      { family: 'Papyrus Atkinson', file: `atkinson-hyperlegible-latin-ext-${weight}-${style}.woff2`, style, weight, range: LATIN_EXT },
    )
  }
}

/** Every font file we ship, once each (the names inside public/fonts/). */
export const FONT_FILES: readonly string[] = [...new Set(FACES.map((f) => f.file))]

/** Where a font file lives: either the site's address, or a function that gives each file's address. */
export type FontSource = string | ((file: string) => string)

/** The normal web address of a font file, e.g. https://papyrus-reader.vercel.app/fonts/x.woff2 */
export function fontFileUrl(baseUrl: string, file: string): string {
  return `${baseUrl.replace(/\/$/, '')}/fonts/${file}`
}

/**
 * @font-face rules for every bundled font. Pass the site's address
 * (e.g. location.origin), or a function that returns each file's address
 * (the reader passes one that hands out the in-memory copies, see
 * lib/fontCache.ts).
 */
export function fontFaceCss(source: FontSource): string {
  const urlFor = typeof source === 'string' ? (file: string) => fontFileUrl(source, file) : source
  return FACES.map(
    (f) => `@font-face {
  font-family: "${f.family}";
  font-style: ${f.style};
  font-weight: ${f.weight};
  font-display: swap;
  src: url("${urlFor(f.file)}") format("woff2");
  unicode-range: ${f.range};
}`,
  ).join('\n')
}

/**
 * Stand-ins shown for a moment while Figtree and Playfair load. They are
 * system fonts stretched to take up the same space, so text doesn't jump
 * when the real font arrives. (Sizes measured against Arial and Times.)
 */
export const FALLBACK_FACES_CSS = `@font-face {
  font-family: "Papyrus Figtree Fallback";
  src: local("Arial"), local("Roboto"), local("Liberation Sans");
  size-adjust: 99.4%;
  ascent-override: 95.5%;
  descent-override: 25.1%;
  line-gap-override: 0%;
}
@font-face {
  font-family: "Papyrus Playfair Fallback";
  src: local("Times New Roman"), local("Noto Serif"), local("Liberation Serif");
  size-adjust: 109%;
  ascent-override: 99.3%;
  descent-override: 23%;
  line-gap-override: 0%;
}`

/** Add the font rules to the app's own page once, for the interface, headings and the font picker. */
export function installAppFonts() {
  if (document.getElementById('papyrus-fonts')) return
  const style = document.createElement('style')
  style.id = 'papyrus-fonts'
  style.textContent = `${fontFaceCss(window.location.origin)}\n${FALLBACK_FACES_CSS}`
  document.head.appendChild(style)
}
