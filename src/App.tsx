/**
 * The top of the app: decides which screen to show.
 * Home lists your books; Reader shows one. See route.ts for how.
 */
import { Button } from '@heroui/react'
import { useEffect, useState } from 'react'
import { AppUpdates } from './components/AppUpdates'
import { Home } from './components/Home'
import { Reader } from './components/Reader'
import { fontCache } from './lib/fontCache'
import { hideSplash } from './lib/splash'
import type { ReaderTheme } from './lib/readerTheme'
import { store, type BookRecord, type ReadingPosition } from './lib/storage'
import { goHome, useRoute } from './route'
import { useAppAccent, useTheme } from './theme'

export default function App() {
  const route = useRoute()
  const { theme, toggleTheme } = useTheme()
  useAppAccent(theme)

  return (
    <>
      {route.name === 'read' ? (
        <ReaderScreen key={route.bookId} bookId={route.bookId} theme={theme} onToggleTheme={toggleTheme} />
      ) : (
        <Home theme={theme} onToggleTheme={toggleTheme} />
      )}
      <AppUpdates visible={route.name === 'home'} />
    </>
  )
}

type Loaded =
  | { state: 'loading' }
  | { state: 'missing' }
  | { state: 'ready'; book: BookRecord; data: ArrayBuffer; position?: ReadingPosition }

/** Loads the book file and saved spot from the device, then shows the Reader. */
function ReaderScreen({ bookId, theme, onToggleTheme }: { bookId: string; theme: ReaderTheme; onToggleTheme: () => void }) {
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })

  useEffect(() => {
    let alive = true
    void (async () => {
      const [book, data, position] = await Promise.all([
        store.getBook(bookId),
        store.getBookFile(bookId),
        store.getPosition(bookId),
        // Give the in-memory font copies a moment to be ready, so the first
        // chapter already uses them (lib/fontCache.ts). Normally instant.
        fontCache.ready(1500),
      ])
      if (!alive) return
      if (!book || !data) {
        hideSplash()
        setLoaded({ state: 'missing' })
        return
      }
      setLoaded({ state: 'ready', book, data, position })
      void store.updateBook(bookId, { lastOpenedAt: Date.now() })
    })()
    return () => {
      alive = false
    }
  }, [bookId])

  // An empty page while the book loads from the device (usually a blink):
  // the cover grows into it (lib/morph.ts).
  if (loaded.state === 'loading') return <div className="book-page min-h-dvh bg-background" />
  if (loaded.state === 'missing') {
    return (
      <div className="book-page grid min-h-dvh place-items-center bg-background p-8 text-center">
        <div>
          <p className="font-serif text-lg font-semibold">This book isn’t on this device anymore.</p>
          <Button variant="primary" onPress={goHome} className="mt-4">
            Back to your library
          </Button>
        </div>
      </div>
    )
  }
  return (
    <Reader
      book={loaded.book}
      data={loaded.data}
      initialPosition={loaded.position}
      theme={theme}
      onToggleTheme={onToggleTheme}
    />
  )
}
