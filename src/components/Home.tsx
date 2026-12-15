/**
 * The home screen: your books, newest first, each with Continue reading.
 * (Version 2 turns this into the full Apple Books style library grid.)
 */
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { bookIdFor } from '../lib/bookId'
import { readBookInfo } from '../lib/epub'
import { requestPersistentStorage, store, type BookRecord, type ReadingPosition } from '../lib/storage'
import { openBook } from '../route'
import type { ReaderTheme } from '../lib/readerTheme'
import { BookCover } from './BookCover'
import { IconButton } from './IconButton'
import { BookIcon, MoonIcon, PlusIcon, SunIcon } from './icons'

interface Entry {
  book: BookRecord
  position?: ReadingPosition
}

async function loadEntries(): Promise<Entry[]> {
  const books = await store.listBooks()
  return Promise.all(books.map(async (book) => ({ book, position: await store.getPosition(book.id) })))
}

export function Home({ theme, onToggleTheme }: { theme: ReaderTheme; onToggleTheme: () => void }) {
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let alive = true
    void loadEntries().then((list) => alive && setEntries(list))
    return () => {
      alive = false
    }
  }, [])

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // lets you pick the same file again later
    if (!file) return

    setBusy(true)
    setError(null)
    try {
      const data = await file.arrayBuffer()
      const info = await readBookInfo(data, file.name.replace(/\.epub$/i, ''))
      if (info.drmLocked) {
        setError(`“${info.title}” is locked with DRM, so Papyrus can’t open it. Only DRM-free EPUB files work.`)
        return
      }
      const id = await bookIdFor(data)
      await store.addBook({ id, title: info.title, author: info.author }, data)
      void requestPersistentStorage()
      openBook(id)
    } catch (err) {
      console.error(err)
      setError('That file couldn’t be opened. Is it an EPUB?')
    } finally {
      setBusy(false)
    }
  }

  async function remove(book: BookRecord) {
    if (!window.confirm(`Remove “${book.title}” from this device?`)) return
    await store.removeBook(book.id)
    setEntries(await loadEntries())
  }

  const pickFile = () => fileInput.current?.click()

  return (
    <div className="mx-auto min-h-dvh max-w-2xl px-5 pt-[max(env(safe-area-inset-top),1rem)] pb-16">
      <header className="flex items-center justify-between py-2">
        <IconButton onClick={onToggleTheme} aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}>
          {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </IconButton>
        <button
          type="button"
          onClick={pickFile}
          disabled={busy}
          className="flex items-center gap-1 rounded-full px-3 py-2 text-[1.0625rem] font-medium text-accent active:opacity-60 disabled:opacity-40"
        >
          <PlusIcon width={20} height={20} />
          {busy ? 'Opening…' : 'Add Book'}
        </button>
      </header>

      <h1 className="mt-1 mb-6 text-[2.125rem] leading-tight font-bold tracking-tight">Reading Now</h1>

      <input
        ref={fileInput}
        type="file"
        accept=".epub,application/epub+zip"
        className="hidden"
        onChange={handleFile}
      />

      {error && (
        <p role="alert" className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950/50 dark:text-red-200">
          {error}
        </p>
      )}

      {entries && entries.length === 0 && (
        <div className="mt-20 flex flex-col items-center text-center">
          <BookIcon width={48} height={48} className="text-neutral-400" />
          <p className="mt-4 font-serif text-xl font-semibold">No books yet</p>
          <p className="mt-1 max-w-xs text-sm text-neutral-500 dark:text-neutral-400">
            Open a DRM-free EPUB. It stays on this device and never gets uploaded.
          </p>
          <button
            type="button"
            onClick={pickFile}
            disabled={busy}
            className="mt-6 rounded-full bg-accent px-6 py-3 font-semibold text-white active:opacity-80 disabled:opacity-50"
          >
            {busy ? 'Opening…' : 'Open an EPUB'}
          </button>
        </div>
      )}

      <ul className="space-y-6">
        {entries?.map(({ book, position }) => (
          <li key={book.id} className="flex gap-4">
            <button type="button" onClick={() => openBook(book.id)} className="w-24 active:opacity-80">
              <BookCover id={book.id} title={book.title} />
            </button>
            <div className="flex min-w-0 flex-1 flex-col py-1">
              <p className="line-clamp-2 font-serif text-lg leading-snug font-semibold">{book.title}</p>
              {book.author && (
                <p className="mt-0.5 truncate text-sm text-neutral-500 dark:text-neutral-400">{book.author}</p>
              )}
              <p className="mt-2 truncate text-xs text-neutral-500 dark:text-neutral-400">
                {position?.chapterLabel ? position.chapterLabel : position ? 'Started' : 'New'}
              </p>
              <div className="mt-auto flex items-center gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => openBook(book.id)}
                  className="rounded-full bg-accent px-4 py-1.5 text-sm font-semibold text-white active:opacity-80"
                >
                  {position ? 'Continue reading' : 'Start reading'}
                </button>
                <button
                  type="button"
                  onClick={() => void remove(book)}
                  className="text-sm text-neutral-500 active:opacity-60 dark:text-neutral-400"
                >
                  Remove
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
