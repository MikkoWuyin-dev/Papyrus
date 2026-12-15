import { describe, expect, it } from 'vitest'
import { readerCss } from './readerTheme'
import { DEFAULT_SETTINGS } from './settings'

const base = 'https://papyrus.example'
const css = (changes: Partial<typeof DEFAULT_SETTINGS> = {}, theme: 'light' | 'dark' = 'light') =>
  readerCss({ ...DEFAULT_SETTINGS, ...changes }, theme, base)

describe('readerCss', () => {
  it('sets the text size, line height and paragraph gap', () => {
    const out = css({ textSize: 24, lineHeight: 1.9, paragraphSpacing: 10 })
    expect(out).toContain('font-size: 24px')
    expect(out).toContain('line-height: 1.9')
    expect(out).toContain('margin-bottom: 10px')
  })

  it("leaves the book's own font alone by default", () => {
    const out = css()
    expect(out).not.toContain('font-family')
    expect(out).not.toContain('@font-face')
  })

  it('loads our font files only when a bundled font is picked', () => {
    const literata = css({ font: 'literata' })
    expect(literata).toContain('@font-face')
    expect(literata).toContain(`${base}/fonts/`)
    expect(literata).toContain('"Papyrus Literata"')

    expect(css({ font: 'figtree' })).toContain('figtree-latin-wght-normal.woff2')
    expect(css({ font: 'playfair' })).toContain('playfair-display-latin-wght-normal.woff2')

    const atkinson = css({ font: 'atkinson' })
    expect(atkinson).toContain('"Papyrus Atkinson"')
    expect(atkinson).toContain('@font-face')
  })

  it('aligns left by default and leaves the book alone only when asked', () => {
    expect(css()).toContain('text-align: left') // Left is the default
    expect(css({ align: 'book' })).not.toContain('text-align')
    expect(css({ align: 'justify' })).toContain('text-align: justify')
    expect(css({ align: 'left' })).toContain('text-align: left')
  })

  it('uses the chosen page text colour for each theme', () => {
    expect(css({ lightBackground: 'sepia' })).toContain('#3b2f22')
    expect(css({ darkBackground: 'dusk' }, 'dark')).toContain('#e8dfcf')
  })

  it('colours links with the accent, darker on light pages', () => {
    expect(css({ accent: 'gold' }, 'light')).toContain('#7a5800')
    expect(css({ accent: 'gold' }, 'dark')).toContain('#e0b04a')
  })
  it('sets the first-line indent only when asked', () => {
    expect(css()).not.toContain('text-indent') // Book's own is the default
    expect(css({ indent: 'none' })).toContain('text-indent: 0')
    expect(css({ indent: 'indent' })).toContain('text-indent: 1.5em')
  })

  it('always lets you select and copy text, even if the book turns it off', () => {
    expect(css()).toContain('user-select: text !important')
    expect(css()).toContain('-webkit-touch-callout: default')
  })

  it('gives chapter titles a tighter line height that the book can still override', () => {
    // Zero weight (:where) and no !important, so a book's own heading styles win.
    expect(css()).toContain(':where(h1, h2, h3, h4, h5, h6) { line-height: 1.25;')
    expect(css()).not.toMatch(/h1[^{]*\{[^}]*line-height: 1\.25 !important/)
  })
})
