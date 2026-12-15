/**
 * Styles we inject into the book's iframe: your reading settings turned
 * into CSS.
 *
 * Every EPUB brings its own CSS, and some of it fights ours (hard-coded
 * white backgrounds, black text, tiny fonts). The `!important` rules below
 * win that fight for the things you control: size, font, spacing,
 * alignment and colours.
 *
 * `readerCss` is a pure function (settings in, CSS text out), so it's easy
 * to test. The engine keeps one stylesheet called "default" in every
 * chapter; `applyReaderCss` swaps its text, which restyles the open chapter
 * on the spot and every chapter opened after it.
 *
 * Why not one stylesheet per theme, like Version 1? The engine leaves old
 * theme stylesheets in place when you switch. With a single "default"
 * sheet that we rewrite, there's never a stale rule left behind.
 */
import type { Rendition } from '@likecoin/epub-ts'
import { fontFaceCss, type FontSource } from './fonts'
import { accentFor, backgroundFor, fontFor, type ReadingSettings } from './settings'

export type ReaderTheme = 'light' | 'dark'

/** Elements that hold running text. Headings are left alone so chapter titles keep the book's look. */
const PROSE = 'body p, body li, body blockquote, body dd, body dt'

/**
 * `fonts` says where the font files are: the site's address, or a function
 * giving each file's address (the reader uses in-memory copies, so a
 * chapter opened with no connection still gets its font).
 */
export function readerCss(settings: ReadingSettings, theme: ReaderTheme, fonts: FontSource): string {
  const background = backgroundFor(settings, theme)
  const accent = accentFor(settings.accent)
  const link = theme === 'dark' ? accent.inkDark : accent.inkLight
  const font = fontFor(settings.font)
  const css: string[] = []

  // Only include the font files when a bundled font is picked.
  if (font.family?.includes('Papyrus ')) css.push(fontFaceCss(fonts))

  css.push(`
html, body { background: transparent !important; }
html { font-size: ${settings.textSize}px !important; }
body {
  box-sizing: border-box !important;
  max-width: 40rem !important;
  margin: 0 auto !important;
  /*
   * Top: room for the "Previous chapter" pill. Bottom padding is ignored by
   * the engine (it sizes the page to the last line of text), which is why
   * the end-of-chapter card sits below the page instead (Reader.tsx).
   * In px, not rem, so the margins don't grow with the text size.
   */
  padding: 56px 20px 16px !important;
  font-size: ${settings.textSize}px !important;
  line-height: ${settings.lineHeight} !important;
  color: ${background.text} !important;
  overflow-wrap: break-word;
  -webkit-text-size-adjust: 100%;
}
${PROSE} { line-height: ${settings.lineHeight} !important; }
/*
 * Chapter titles: without a line height of their own they inherit the
 * reading one (1.6 and up), which leaves a wide gap between the lines of a
 * two-line title. :where() keeps this rule at zero weight, so any line
 * height the book sets for its headings still wins.
 */
:where(h1, h2, h3, h4, h5, h6) { line-height: 1.25; text-wrap: balance; }
body p { margin-top: 0 !important; margin-bottom: ${settings.paragraphSpacing}px !important; }
body * { background-color: transparent !important; }
body a, body a * { color: ${link} !important; }
img, svg, video { max-width: 100% !important; height: auto !important; }
`)

  if (font.family) {
    // Code samples keep a fixed-width font.
    css.push(`body, body *:not(code):not(pre):not(kbd):not(samp) { font-family: ${font.family} !important; }`)
  }

  if (settings.align === 'left') {
    css.push(`${PROSE} { text-align: left !important; hyphens: manual !important; }`)
  } else if (settings.align === 'justify') {
    // Hyphenation stops justified lines from getting big gaps between words.
    css.push(`${PROSE} { text-align: justify !important; hyphens: auto !important; -webkit-hyphens: auto !important; }`)
  }

  if (settings.indent === 'none') {
    css.push(`body p { text-indent: 0 !important; }`)
  } else if (settings.indent === 'indent') {
    // 1.5em: the size most printed novels use.
    css.push(`body p { text-indent: 1.5em !important; }`)
  }

  // Copy text: some books switch off text selection in their CSS. Long-press
  // must always select, so the phone's own Copy menu appears.
  css.push(`
body, body * { -webkit-user-select: text !important; user-select: text !important; -webkit-touch-callout: default !important; }
::selection { background-color: ${accent.fill}80 !important; }
`)

  if (theme === 'dark') {
    // Books often hard-code black text. In the dark, everything takes our light text colour.
    css.push(`body *:not(a) { color: inherit !important; border-color: rgba(255, 255, 255, 0.15) !important; }`)
  }

  return css.join('\n')
}

/** Restyle the open chapter now, and every chapter shown after it. */
export function applyReaderCss(rendition: Rendition, css: string) {
  rendition.themes.registerCss('default', css)
}
