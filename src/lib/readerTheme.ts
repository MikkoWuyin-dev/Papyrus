/**
 * Styles we inject into the book's iframe.
 *
 * Every EPUB brings its own CSS, and some of it fights ours (hard-coded
 * white backgrounds, black text). The `!important` rules below win that
 * fight for the things that matter in V1: colours and comfortable margins.
 * Text colours: #1d1d1f on the light page (#f5f9fc), #e4e9ed on the dark
 * page (#0b141c); links use the brand blue that's readable on each.
 *
 * Why the `body.papyrus-dark` prefix? The engine adds the theme's name as a
 * class on the book's <body> and leaves old theme styles in place when you
 * switch. Scoping each theme to its class means only the active one applies.
 */
import type { Rendition } from '@likecoin/epub-ts'

export type ReaderTheme = 'light' | 'dark'

const themeName = (theme: ReaderTheme) => `papyrus-${theme}`

const BASE_CSS = `
html, body { background: transparent !important; }
body {
  box-sizing: border-box !important;
  max-width: 40rem !important;
  margin: 0 auto !important;
  /*
   * Top: room for the "Previous chapter" pill. Bottom padding is ignored by
   * the engine (it sizes the page to the last line of text), which is why
   * the end-of-chapter card now sits below the page instead (Reader.tsx).
   */
  padding: 3.5rem 1.25rem 1rem !important;
  font-size: 1.125rem;
  line-height: 1.65;
  overflow-wrap: break-word;
  -webkit-text-size-adjust: 100%;
}
img, svg, video { max-width: 100% !important; height: auto !important; }
`

const LIGHT_CSS = `
body.papyrus-light { color: #1d1d1f !important; }
body.papyrus-light a { color: #1c6e9e !important; }
`

const DARK_CSS = `
body.papyrus-dark { color: #e4e9ed !important; }
body.papyrus-dark * {
  color: inherit !important;
  background-color: transparent !important;
  border-color: rgba(255, 255, 255, 0.15) !important;
}
body.papyrus-dark a { color: #89cff0 !important; }
`

export function registerReaderThemes(rendition: Rendition) {
  rendition.themes.registerCss('default', BASE_CSS)
  rendition.themes.registerCss(themeName('light'), LIGHT_CSS)
  rendition.themes.registerCss(themeName('dark'), DARK_CSS)
}

export function selectReaderTheme(rendition: Rendition, theme: ReaderTheme) {
  rendition.themes.select(themeName(theme))
}
