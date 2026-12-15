/**
 * Your reading settings: text size, font, spacing, alignment, colours,
 * the progress indicator and a few reading helpers.
 *
 * Analogy: a single sticky note on the fridge. Every part of the app reads
 * the same note, and when one part changes it, everyone who's looking is
 * told straight away (that's `subscribe`). The note is kept in localStorage,
 * the browser's small key/value store, so it survives a refresh.
 *
 * Saved data can be old or hand-edited, so `sanitizeSettings` checks every
 * value on the way in: numbers are kept inside their range and unknown
 * choices fall back to the default. A broken note can never break the app.
 */
import { useSyncExternalStore } from 'react'

// ---------------------------------------------------------------------------
// The choices on offer
// ---------------------------------------------------------------------------

export interface FontOption {
  id: string
  label: string
  /** CSS font-family list, or null for "keep the book's own font". */
  family: string | null
}

export const FONTS = [
  { id: 'book', label: 'Book’s own', family: null },
  // Literata was designed for reading long text on screens (Google Play Books).
  { id: 'literata', label: 'Literata', family: '"Papyrus Literata", Georgia, serif' },
  { id: 'serif', label: 'Classic serif', family: '"Iowan Old Style", "New York", Georgia, "Times New Roman", serif' },
  { id: 'sans', label: 'Sans', family: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif' },
  // Figtree: the app's own interface font, clean and friendly.
  { id: 'figtree', label: 'Figtree', family: '"Papyrus Figtree", system-ui, sans-serif' },
  // Playfair Display: the headings font. Elegant, but best at larger text sizes.
  { id: 'playfair', label: 'Playfair', family: '"Papyrus Playfair", Georgia, serif' },
  // Atkinson Hyperlegible: made by the Braille Institute to keep letters easy to tell apart.
  { id: 'atkinson', label: 'Hyperlegible', family: '"Papyrus Atkinson", system-ui, sans-serif' },
] as const satisfies readonly FontOption[]

export type FontId = (typeof FONTS)[number]['id']

export interface BackgroundOption {
  id: string
  label: string
  /** The page colour behind the text. */
  page: string
  /** The text colour that reads well on it. */
  text: string
}

/** Page colours for the light theme. The first one is the default. */
export const LIGHT_BACKGROUNDS = [
  { id: 'papyrus', label: 'Papyrus', page: '#f8f5ee', text: '#1a1712' },
  { id: 'mist', label: 'Mist', page: '#f5f9fc', text: '#1d1d1f' },
  { id: 'white', label: 'White', page: '#ffffff', text: '#1d1d1f' },
  { id: 'sepia', label: 'Sepia', page: '#f4ecd8', text: '#3b2f22' },
  { id: 'stone', label: 'Stone', page: '#e9e8e4', text: '#1f1f1f' },
] as const satisfies readonly BackgroundOption[]

/** Page colours for the dark theme. The first one is the default. */
export const DARK_BACKGROUNDS = [
  { id: 'ink', label: 'Ink', page: '#09090a', text: '#e8e6e1' },
  { id: 'night', label: 'Night', page: '#0b141c', text: '#e4e9ed' },
  { id: 'black', label: 'Black', page: '#000000', text: '#d9d9d9' },
  { id: 'charcoal', label: 'Charcoal', page: '#1c1c1e', text: '#e5e5e7' },
  { id: 'navy', label: 'Navy', page: '#0e1a2e', text: '#e3e9f2' },
  { id: 'dusk', label: 'Dusk', page: '#1e1a15', text: '#e8dfcf' },
] as const satisfies readonly BackgroundOption[]

export type LightBackgroundId = (typeof LIGHT_BACKGROUNDS)[number]['id']
export type DarkBackgroundId = (typeof DARK_BACKGROUNDS)[number]['id']

export interface AccentOption {
  id: string
  label: string
  /** Button colour. */
  fill: string
  /** Text and icons on top of `fill`. */
  onFill: string
  /** Button colour in the light theme, when it differs from `fill`. */
  fillLight?: string
  /** Text and icons on top of `fillLight`. */
  onFillLight?: string
  /** The accent as TEXT (links, highlights) on light pages. Darker than `fill`, so it's readable. */
  inkLight: string
  /** The accent as text on dark pages. */
  inkDark: string
}

/** Accent colours for buttons, links and highlights. The first is the brand default. */
export const ACCENTS = [
  {
    id: 'brand',
    label: 'Lapis',
    fill: '#8eabff',
    onFill: '#0b1633',
    fillLight: '#2f5bbf',
    onFillLight: '#ffffff',
    inkLight: '#2f5bbf',
    inkDark: '#8eabff',
  },
  { id: 'gold', label: 'Gold', fill: '#e0b04a', onFill: '#0b1633', inkLight: '#7a5800', inkDark: '#e0b04a' },
  { id: 'teal', label: 'Teal', fill: '#5fd4c4', onFill: '#06302b', inkLight: '#0b6359', inkDark: '#5fd4c4' },
  { id: 'green', label: 'Green', fill: '#8fd694', onFill: '#0f3313', inkLight: '#2a6a2f', inkDark: '#8fd694' },
  { id: 'purple', label: 'Purple', fill: '#b9a6ff', onFill: '#241452', inkLight: '#5639c2', inkDark: '#b9a6ff' },
  { id: 'rose', label: 'Rose', fill: '#ffa3b8', onFill: '#4a0d1d', inkLight: '#a62a49', inkDark: '#ffa3b8' },
  { id: 'orange', label: 'Orange', fill: '#ffb067', onFill: '#3f1d00', inkLight: '#984800', inkDark: '#ffb067' },
] as const satisfies readonly AccentOption[]

export type AccentId = (typeof ACCENTS)[number]['id']

export type TextAlign = 'book' | 'left' | 'justify'

/** First-line indent: keep the book's own, none at all, or a book-style indent. */
export type ParagraphIndent = 'book' | 'none' | 'indent'

// ---------------------------------------------------------------------------
// The settings themselves
// ---------------------------------------------------------------------------

export interface ReadingSettings {
  /** Text size in CSS pixels, 14 to 40 (like Novel Phoenix's slider). */
  textSize: number
  font: FontId
  /** Space between lines, as a multiple of the text size (1.6 = 160%). */
  lineHeight: number
  /** Gap after each paragraph, in pixels. */
  paragraphSpacing: number
  align: TextAlign
  indent: ParagraphIndent
  lightBackground: LightBackgroundId
  darkBackground: DarkBackgroundId
  accent: AccentId
  /** Progress indicator: "34%" in the top bar. */
  showPercent: boolean
  /** Progress indicator: "19/81", your place in the contents list, in the top bar. */
  showChapter: boolean
  /** Progress indicator: a thin line under the top bar that fills as you read. */
  showProgressBar: boolean
  /** A round "back to the top" button once you've scrolled down a chapter. */
  showBackToTop: boolean
  /** Scroll to the end of a chapter and the next one opens by itself after a short countdown. */
  autoNextChapter: boolean
  /** Auto scroll speed, 1 (slow) to 10 (fast). See lib/autoScroll.ts for the pixels per second. */
  autoScrollSpeed: number
}

/** Ranges for the sliders: [smallest, largest, step]. */
export const RANGES = {
  textSize: [14, 40, 1],
  lineHeight: [1.2, 2.4, 0.1],
  paragraphSpacing: [0, 40, 2],
  autoScrollSpeed: [1, 10, 1],
} as const

export const DEFAULT_SETTINGS: ReadingSettings = {
  textSize: 18,
  font: 'book',
  lineHeight: 1.6,
  paragraphSpacing: 16,
  // Left, not the book's own: many books justify their text, which on a
  // narrow phone screen stretches the gaps between words.
  align: 'left',
  indent: 'book',
  lightBackground: 'papyrus',
  darkBackground: 'ink',
  accent: 'brand',
  showPercent: true,
  showChapter: false,
  showProgressBar: true,
  showBackToTop: true,
  // Off by default: a chapter changing by itself would surprise you the first time.
  autoNextChapter: false,
  autoScrollSpeed: 3,
}

const ALIGNS: readonly TextAlign[] = ['book', 'left', 'justify']
const INDENTS: readonly ParagraphIndent[] = ['book', 'none', 'indent']

/** Keep a number inside [min, max] and on the slider's steps (so 1.6000000001 becomes 1.6). */
export function snap(value: unknown, [min, max, step]: readonly [number, number, number], fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  const clamped = Math.min(max, Math.max(min, value))
  const stepped = min + Math.round((clamped - min) / step) * step
  // Round off floating-point dust: 1.2 + 4 * 0.1 is 1.6000000000000003 in JavaScript.
  return Number(stepped.toFixed(4))
}

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback
}

const ids = <T extends { id: string }>(list: readonly T[]) => list.map((item) => item.id as T['id'])

/** Turn anything (old saved data, a hand-edited value, nothing) into valid settings. */
export function sanitizeSettings(raw: unknown): ReadingSettings {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const d = DEFAULT_SETTINGS
  const bool = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback)
  return {
    textSize: snap(r.textSize, RANGES.textSize, d.textSize),
    font: pick(r.font, ids(FONTS), d.font),
    lineHeight: snap(r.lineHeight, RANGES.lineHeight, d.lineHeight),
    paragraphSpacing: snap(r.paragraphSpacing, RANGES.paragraphSpacing, d.paragraphSpacing),
    align: pick(r.align, ALIGNS, d.align),
    indent: pick(r.indent, INDENTS, d.indent),
    lightBackground: pick(r.lightBackground, ids(LIGHT_BACKGROUNDS), d.lightBackground),
    darkBackground: pick(r.darkBackground, ids(DARK_BACKGROUNDS), d.darkBackground),
    accent: pick(r.accent, ids(ACCENTS), d.accent),
    showPercent: bool(r.showPercent, d.showPercent),
    showChapter: bool(r.showChapter, d.showChapter),
    showProgressBar: bool(r.showProgressBar, d.showProgressBar),
    showBackToTop: bool(r.showBackToTop, d.showBackToTop),
    autoNextChapter: bool(r.autoNextChapter, d.autoNextChapter),
    autoScrollSpeed: snap(r.autoScrollSpeed, RANGES.autoScrollSpeed, d.autoScrollSpeed),
  }
}

// Small lookups used by the reader and the settings panel.
export const fontFor = (id: FontId) => FONTS.find((f) => f.id === id) ?? FONTS[0]
export const accentFor = (id: AccentId) => ACCENTS.find((a) => a.id === id) ?? ACCENTS[0]
export function backgroundFor(settings: ReadingSettings, theme: 'light' | 'dark'): BackgroundOption {
  return theme === 'dark'
    ? (DARK_BACKGROUNDS.find((b) => b.id === settings.darkBackground) ?? DARK_BACKGROUNDS[0])
    : (LIGHT_BACKGROUNDS.find((b) => b.id === settings.lightBackground) ?? LIGHT_BACKGROUNDS[0])
}

// ---------------------------------------------------------------------------
// Saving and sharing the settings
// ---------------------------------------------------------------------------

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export const SETTINGS_KEY = 'papyrus:reading-settings'

export function createSettingsStore(storage: KeyValueStorage | undefined, key = SETTINGS_KEY) {
  let current: ReadingSettings | null = null
  const listeners = new Set<() => void>()

  function read(): ReadingSettings {
    try {
      const saved = storage?.getItem(key)
      return sanitizeSettings(saved ? JSON.parse(saved) : null)
    } catch {
      return { ...DEFAULT_SETTINGS } // unreadable JSON: start fresh
    }
  }

  function write(next: ReadingSettings) {
    current = next
    try {
      storage?.setItem(key, JSON.stringify(next))
    } catch {
      // Storage full or blocked (private mode): the change still applies until you close the tab.
    }
    listeners.forEach((notify) => notify())
  }

  const get = (): ReadingSettings => (current ??= read())

  return {
    get,
    /** Change some settings, e.g. update({ textSize: 20 }). */
    update(changes: Partial<ReadingSettings>) {
      write(sanitizeSettings({ ...get(), ...changes }))
    },
    reset() {
      write({ ...DEFAULT_SETTINGS })
    },
    /** Re-read from storage (another tab changed it). */
    reload() {
      current = read()
      listeners.forEach((notify) => notify())
    },
    subscribe(onChange: () => void) {
      listeners.add(onChange)
      return () => {
        listeners.delete(onChange)
      }
    },
  }
}

export type SettingsStore = ReturnType<typeof createSettingsStore>

/** The settings store the app uses. Tests make their own. */
export const settingsStore = createSettingsStore(typeof localStorage === 'undefined' ? undefined : localStorage)

// If you have Papyrus open in two tabs, a change in one shows up in the other.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === SETTINGS_KEY) settingsStore.reload()
  })
}

/** React hook: the current settings, re-rendering whenever they change. */
export function useReadingSettings(): ReadingSettings {
  return useSyncExternalStore(settingsStore.subscribe, settingsStore.get)
}
