/**
 * App-wide light/dark theme.
 *
 * The first time you open Papyrus it follows your phone's setting. Once you
 * tap the sun/moon button, your choice is remembered in localStorage.
 * index.html applies the saved choice before the page paints, so there's
 * no white flash when you open the app at night.
 */
import { useCallback, useEffect, useState } from 'react'
import type { ReaderTheme } from './lib/readerTheme'

const KEY = 'papyrus:theme'

function initialTheme(): ReaderTheme {
  const saved = localStorage.getItem(KEY)
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function useTheme() {
  const [theme, setTheme] = useState<ReaderTheme>(initialTheme)

  useEffect(() => {
    // HeroUI reads the theme from <html>: the "dark"/"light" class and data-theme.
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    root.classList.toggle('light', theme === 'light')
    root.dataset.theme = theme
    // The phone's status bar colour, matched to the page background.
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#0b141c' : '#f5f9fc')
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark'
      localStorage.setItem(KEY, next)
      return next
    })
  }, [])

  return { theme, toggleTheme }
}
