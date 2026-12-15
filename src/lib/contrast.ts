/**
 * How readable is one colour on top of another?
 *
 * This is the WCAG contrast ratio: 1 means "the same colour" and 21 means
 * "black on white". Body text needs at least 4.5. We use it in tests to
 * check that every background and accent colour Papyrus offers can still
 * be read, so a new swatch can't quietly make the text hard to see.
 */

/** "#89cff0" -> [137, 207, 240] */
export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? [...clean].map((c) => c + c).join('') : clean
  const n = Number.parseInt(full, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** How bright a colour looks to the eye, from 0 (black) to 1 (white). */
function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(foreground: string, background: string): number {
  const a = luminance(foreground)
  const b = luminance(background)
  const [light, dark] = a > b ? [a, b] : [b, a]
  return (light + 0.05) / (dark + 0.05)
}
