/**
 * App-wide light/dark theme.
 *
 * The first time you open Papyrus it follows your phone's setting. Once you
 * tap the sun/moon button, your choice is remembered in localStorage.
 * index.html applies the saved choice before the page paints, so there's
 * no white flash when you open the app at night.
 */
import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { withViewTransition } from './lib/viewTransition'
import type { ReaderTheme } from './lib/readerTheme'
import { accentFor, useReadingSettings } from './lib/settings'

const KEY = 'papyrus:theme'

function initialTheme(): ReaderTheme {
  const saved = localStorage.getItem(KEY)
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function useTheme() {
  const [theme, setTheme] = useState<ReaderTheme>(initialTheme)

  // A layout effect, so <html> already has the new theme when the light/dark
  // cross-fade takes its "after" picture (see toggleTheme).
  useLayoutEffect(() => {
    // HeroUI reads the theme from <html>: the "dark"/"light" class and data-theme.
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    root.classList.toggle('light', theme === 'light')
    root.dataset.theme = theme
    // The phone's status bar colour, matched to the page background.
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#09090a' : '#f8f5ee')
  }, [theme])

  const toggleTheme = useCallback(() => {
    // Light and dark cross-fade instead of snapping (lib/viewTransition.ts).
    withViewTransition('theme', () =>
      setTheme((current) => {
        const next = current === 'dark' ? 'light' : 'dark'
        localStorage.setItem(KEY, next)
        return next
      }),
    )
  }, [])

  return { theme, toggleTheme }
}

/**
 * Your accent colour (Reading settings > Accent) for buttons, links and
 * highlights across the whole app.
 *
 * HeroUI paints buttons with the CSS variables --accent and friends. We
 * set them on <html>, which beats the defaults in index.css. With the
 * brand colour picked we remove them again, so index.css is in charge.
 */
export function useAppAccent(theme: ReaderTheme) {
  const { accent } = useReadingSettings()

  useEffect(() => {
    const style = document.documentElement.style
    const names = ['--accent', '--accent-foreground', '--accent-soft-foreground', '--focus', '--link', '--blue-ink']
    if (accent === 'brand') {
      names.forEach((name) => style.removeProperty(name))
      return
    }
    const a = accentFor(accent)
    const ink = theme === 'dark' ? a.inkDark : a.inkLight
    style.setProperty('--accent', a.fill)
    style.setProperty('--accent-foreground', a.onFill)
    style.setProperty('--accent-soft-foreground', ink)
    style.setProperty('--focus', ink)
    style.setProperty('--link', ink)
    style.setProperty('--blue-ink', ink)
  }, [accent, theme])
}
