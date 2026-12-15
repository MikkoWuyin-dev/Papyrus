/**
 * The two reading fonts that ship with Papyrus (Literata and Atkinson
 * Hyperlegible). The files live in public/fonts/ with their licences
 * (SIL Open Font License, free to bundle).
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

interface Face {
  family: string
  file: string
  style: 'normal' | 'italic'
  /** One weight, or "200 900" for a variable font that covers a range. */
  weight: string
  range: string
}

const FACES: Face[] = []
for (const style of ['normal', 'italic'] as const) {
  FACES.push(
    { family: 'Papyrus Literata', file: `literata-latin-wght-${style}.woff2`, style, weight: '200 900', range: LATIN },
    { family: 'Papyrus Literata', file: `literata-latin-ext-wght-${style}.woff2`, style, weight: '200 900', range: LATIN_EXT },
  )
  for (const weight of ['400', '700']) {
    FACES.push(
      { family: 'Papyrus Atkinson', file: `atkinson-hyperlegible-latin-${weight}-${style}.woff2`, style, weight, range: LATIN },
      { family: 'Papyrus Atkinson', file: `atkinson-hyperlegible-latin-ext-${weight}-${style}.woff2`, style, weight, range: LATIN_EXT },
    )
  }
}

/** @font-face rules pointing at `${baseUrl}/fonts/...`. Pass the site's address (e.g. location.origin). */
export function fontFaceCss(baseUrl: string): string {
  const base = baseUrl.replace(/\/$/, '')
  return FACES.map(
    (f) => `@font-face {
  font-family: "${f.family}";
  font-style: ${f.style};
  font-weight: ${f.weight};
  font-display: swap;
  src: url("${base}/fonts/${f.file}") format("woff2");
  unicode-range: ${f.range};
}`,
  ).join('\n')
}

/** Add the font rules to the app's own page once, so the font picker can show each font. */
export function installAppFonts() {
  if (document.getElementById('papyrus-fonts')) return
  const style = document.createElement('style')
  style.id = 'papyrus-fonts'
  style.textContent = fontFaceCss(window.location.origin)
  document.head.appendChild(style)
}
