import { describe, expect, it, vi } from 'vitest'
import { contrastRatio } from './contrast'
import {
  ACCENTS,
  DARK_BACKGROUNDS,
  DEFAULT_SETTINGS,
  FONTS,
  LIGHT_BACKGROUNDS,
  RANGES,
  backgroundFor,
  createSettingsStore,
  sanitizeSettings,
  snap,
} from './settings'

/** A pretend localStorage, so tests don't need a browser. */
function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    data,
  }
}

describe('snap', () => {
  it('rounds to the slider step and keeps inside the range', () => {
    expect(snap(17.4, RANGES.textSize, 18)).toBe(17)
    expect(snap(99, RANGES.textSize, 18)).toBe(40)
    expect(snap(3, RANGES.textSize, 18)).toBe(14)
    expect(snap(1.6500001, RANGES.lineHeight, 1.6)).toBe(1.7)
    expect(snap(1.2 + 0.1 + 0.1, RANGES.lineHeight, 1.6)).toBe(1.4) // no 1.4000000000000001
  })

  it('falls back when the value is not a number', () => {
    expect(snap('big', RANGES.textSize, 18)).toBe(18)
    expect(snap(Number.NaN, RANGES.textSize, 18)).toBe(18)
    expect(snap(undefined, RANGES.textSize, 18)).toBe(18)
  })
})

describe('sanitizeSettings', () => {
  it('gives the defaults for nothing or junk', () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(sanitizeSettings('hello')).toEqual(DEFAULT_SETTINGS)
    expect(sanitizeSettings([1, 2])).toEqual(DEFAULT_SETTINGS)
  })

  it('moves the removed Classic serif and Sans fonts back to the default', () => {
    expect(sanitizeSettings({ font: 'serif' }).font).toBe(DEFAULT_SETTINGS.font)
    expect(sanitizeSettings({ font: 'sans', textSize: 22 })).toEqual({ ...DEFAULT_SETTINGS, textSize: 22 })
    expect(FONTS.map((f) => f.id)).not.toContain('serif')
    expect(FONTS.map((f) => f.id)).not.toContain('sans')
  })

  it('keeps good values and replaces bad ones one by one', () => {
    const result = sanitizeSettings({
      textSize: 24,
      font: 'comic-sans', // not one of ours
      align: 'justify',
      accent: 'gold',
      darkBackground: 'pink', // not one of ours
      showPercent: 'yes', // not true/false
      showProgressBar: false,
      indent: 'indent',
      autoNextChapter: 'please', // not true/false
      showBackToTop: false,
    })
    expect(result.textSize).toBe(24)
    expect(result.font).toBe(DEFAULT_SETTINGS.font)
    expect(result.align).toBe('justify')
    expect(result.accent).toBe('gold')
    expect(result.darkBackground).toBe(DEFAULT_SETTINGS.darkBackground)
    expect(result.showPercent).toBe(DEFAULT_SETTINGS.showPercent)
    expect(result.showProgressBar).toBe(false)
    expect(result.indent).toBe('indent')
    expect(result.autoNextChapter).toBe(DEFAULT_SETTINGS.autoNextChapter)
    expect(result.showBackToTop).toBe(false)
  })

  it('drops alignments and indents we no longer offer', () => {
    expect(sanitizeSettings({ align: 'center' }).align).toBe(DEFAULT_SETTINGS.align)
    expect(sanitizeSettings({ indent: 'huge' }).indent).toBe(DEFAULT_SETTINGS.indent)
  })

  it('keeps auto next chapter off and back-to-top on by default', () => {
    expect(DEFAULT_SETTINGS.autoNextChapter).toBe(false)
    expect(DEFAULT_SETTINGS.showBackToTop).toBe(true)
  })
})

describe('settings store', () => {
  it('starts with the defaults', () => {
    const store = createSettingsStore(memoryStorage())
    expect(store.get()).toEqual(DEFAULT_SETTINGS)
  })

  it('saves changes and reads them back in a fresh store', () => {
    const storage = memoryStorage()
    createSettingsStore(storage).update({ textSize: 26, font: 'literata' })

    const later = createSettingsStore(storage)
    expect(later.get().textSize).toBe(26)
    expect(later.get().font).toBe('literata')
    expect(later.get().lineHeight).toBe(DEFAULT_SETTINGS.lineHeight)
  })

  it('cleans up out-of-range changes', () => {
    const store = createSettingsStore(memoryStorage())
    store.update({ textSize: 400 })
    expect(store.get().textSize).toBe(40)
  })

  it('tells listeners about every change, and stops when asked', () => {
    const store = createSettingsStore(memoryStorage())
    const listener = vi.fn()
    const stop = store.subscribe(listener)

    store.update({ showChapter: true })
    store.reset()
    expect(listener).toHaveBeenCalledTimes(2)

    stop()
    store.update({ showChapter: false })
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('reset goes back to the defaults', () => {
    const store = createSettingsStore(memoryStorage())
    store.update({ textSize: 30, accent: 'rose', align: 'justify' })
    store.reset()
    expect(store.get()).toEqual(DEFAULT_SETTINGS)
  })

  it('survives broken saved data', () => {
    const store = createSettingsStore(memoryStorage({ 'papyrus:reading-settings': '{not json' }))
    expect(store.get()).toEqual(DEFAULT_SETTINGS)
  })

  it('still works when storage refuses to save (private mode)', () => {
    const storage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
      removeItem: () => {},
    }
    const store = createSettingsStore(storage)
    store.update({ textSize: 22 })
    expect(store.get().textSize).toBe(22)
  })

  it('works with no storage at all', () => {
    const store = createSettingsStore(undefined)
    store.update({ textSize: 20 })
    expect(store.get().textSize).toBe(20)
  })

  it('picks up changes made in another tab on reload', () => {
    const storage = memoryStorage()
    const tabA = createSettingsStore(storage)
    const tabB = createSettingsStore(storage)
    expect(tabB.get().textSize).toBe(DEFAULT_SETTINGS.textSize)

    tabA.update({ textSize: 32 })
    tabB.reload()
    expect(tabB.get().textSize).toBe(32)
  })

  it("can be used without `this` (e.g. passed straight to an onClick)", () => {
    const store = createSettingsStore(memoryStorage())
    const { update, get } = store
    update({ textSize: 21 })
    expect(get().textSize).toBe(21)
  })
})

describe('colours are readable', () => {
  // WCAG asks for 4.5:1 for normal text. We hold every choice to that.
  const AA = 4.5

  it.each([...LIGHT_BACKGROUNDS, ...DARK_BACKGROUNDS])('$label page: text is readable', (bg) => {
    expect(contrastRatio(bg.text, bg.page)).toBeGreaterThanOrEqual(AA)
  })

  it.each(ACCENTS)('$label: text on the button is readable', (accent) => {
    expect(contrastRatio(accent.onFill, accent.fill)).toBeGreaterThanOrEqual(AA)
  })

  it.each(ACCENTS.filter((a) => 'fillLight' in a))('$label: text on the light-theme button is readable', (accent) => {
    expect(contrastRatio(accent.onFillLight, accent.fillLight)).toBeGreaterThanOrEqual(AA)
  })

  it.each(ACCENTS)('$label: links are readable on every light page', (accent) => {
    for (const bg of LIGHT_BACKGROUNDS) expect(contrastRatio(accent.inkLight, bg.page)).toBeGreaterThanOrEqual(AA)
  })

  it.each(ACCENTS)('$label: links are readable on every dark page', (accent) => {
    for (const bg of DARK_BACKGROUNDS) expect(contrastRatio(accent.inkDark, bg.page)).toBeGreaterThanOrEqual(AA)
  })

  it('uses the page colour for the current theme', () => {
    const settings = { ...DEFAULT_SETTINGS, lightBackground: 'sepia' as const, darkBackground: 'black' as const }
    expect(backgroundFor(settings, 'light').page).toBe('#f4ecd8')
    expect(backgroundFor(settings, 'dark').page).toBe('#000000')
  })
})

describe('contrastRatio', () => {
  it('matches the known extremes', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5)
  })
})
