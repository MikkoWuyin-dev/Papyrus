/**
 * Is text on the liquid glass still readable?
 *
 * Glass is partly see-through, so the colour behind a menu's text is the
 * panel's tint mixed with whatever the book shows underneath. This test reads
 * the real numbers out of index.css and checks the worst cases, so making the
 * glass clearer can never quietly make its text hard to read.
 *
 * Analogy: frosted bathroom glass. The more you can see through it, the more
 * the stuff behind it shows up in the words painted on it.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrastRatio, hexToRgb } from './contrast'
import { DARK_BACKGROUNDS, LIGHT_BACKGROUNDS } from './settings'

const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8')

/** The value of a CSS variable inside the first block that starts with `selector`. */
function cssVar(selector: string, name: string): string {
  const start = css.indexOf(selector)
  if (start === -1) throw new Error(`${selector} not found`)
  const from = start + selector.length
  const block = css.slice(from, css.indexOf('}', from))
  const match = block.match(new RegExp(`${name}:\\s*([^;]+);`))
  if (!match) throw new Error(`${name} not found in ${selector}`)
  return match[1].trim()
}

/** How solid each kind of glass is, as 0..1 (from "--glass-tint: 84%"). */
const tint = {
  glass: Number(css.match(/var\(--glass-tint,\s*(\d+)%\)/)![1]) / 100,
  strong: Number(cssVar('}\n.glass-strong {', '--glass-tint').replace('%', '')) / 100,
}

const toHex = (rgb: number[]) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
/** `amount` of `a` laid over `b`. */
const mix = (a: string, b: string, amount: number) =>
  toHex(hexToRgb(a).map((v, i) => v * amount + hexToRgb(b)[i] * (1 - amount)))

const themes = {
  light: { selector: ':root,\n  .light', pages: LIGHT_BACKGROUNDS },
  dark: { selector: '.dark,\n  [data-theme="dark"]', pages: DARK_BACKGROUNDS },
}

describe('liquid glass', () => {
  it('is see-through enough to read as glass', () => {
    expect(tint.glass).toBeLessThanOrEqual(0.75)
    expect(tint.strong).toBeLessThan(0.9)
  })

  for (const [name, { selector, pages }] of Object.entries(themes)) {
    const colour = (v: string) => cssVar(selector, v)
    const overlay = colour('--overlay')
    const foreground = colour('--foreground')
    const muted = colour('--muted')

    it(`keeps grey text on big panels readable in the ${name} theme, even over the book's text`, () => {
      // Worst case: a letter of book text right behind the grey text, not blurred at all.
      for (const page of pages) {
        const behind = mix(overlay, page.text, tint.strong)
        expect(contrastRatio(muted, behind), `${page.id}`).toBeGreaterThanOrEqual(4.5)
        expect(contrastRatio(foreground, behind), `${page.id}`).toBeGreaterThanOrEqual(7)
      }
    })

    it(`keeps text on small glass controls readable in the ${name} theme`, () => {
      // The blur mixes the book's text into its page; about 30% ink is a dense paragraph.
      for (const page of pages) {
        const blurredBook = mix(page.page, page.text, 0.7)
        const behind = mix(overlay, blurredBook, tint.glass)
        expect(contrastRatio(foreground, behind), `${page.id}`).toBeGreaterThanOrEqual(7)
      }
    })
  }
})
