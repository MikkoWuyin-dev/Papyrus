/**
 * The home screen: your library, newest first, each book with Continue reading.
 * Built from HeroUI pieces: Button, Card, Alert and AlertDialog.
 */
import { Alert, AlertDialog, Button, Card } from '@heroui/react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { bookIdFor } from '../lib/bookId'
import { readBookInfo } from '../lib/epub'
import type { ReaderTheme } from '../lib/readerTheme'
import { requestPersistentStorage, store, type BookRecord, type ReadingPosition } from '../lib/storage'
import { openBook } from '../route'
import { BookCover } from './BookCover'
import { MoonIcon, PlusIcon, SunIcon, TrashIcon } from './icons'
import { Logo } from './Logo'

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
  /** The book waiting for you to confirm "Remove", if any. */
  const [removing, setRemoving] = useState<BookRecord | null>(null)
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

  async function confirmRemove() {
    if (!removing) return
    await store.removeBook(removing.id)
    setRemoving(null)
    setEntries(await loadEntries())
  }

  const pickFile = () => fileInput.current?.click()

  return (
    <div className="mx-auto min-h-dvh max-w-2xl px-5 pt-[max(env(safe-area-inset-top),1rem)] pb-16">
      <header className="flex items-center gap-2 py-2">
        <Logo width={40} height={40} className="-ml-1" />
        <span className="font-serif text-xl font-semibold tracking-tight">Papyrus</span>
        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            isIconOnly
            onPress={onToggleTheme}
            aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
            className="rounded-full"
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </Button>
          <Button variant="primary" onPress={pickFile} isPending={busy} className="rounded-full">
            {!busy && <PlusIcon width={18} height={18} />}
            {busy ? 'Opening…' : 'Add book'}
          </Button>
        </div>
      </header>

      <h1 className="mt-6 mb-6 text-3xl leading-tight font-bold tracking-tight">Your library</h1>

      <input
        ref={fileInput}
        type="file"
        accept=".epub,application/epub+zip"
        className="hidden"
        onChange={handleFile}
      />

      {error && (
        <Alert status="danger" className="mb-6">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Couldn’t add that book</Alert.Title>
            <Alert.Description>{error}</Alert.Description>
          </Alert.Content>
        </Alert>
      )}

      {entries && entries.length === 0 && (
        <Card className="mt-10 items-center gap-0 px-6 py-10 text-center">
          <Logo width={72} height={72} />
          <p className="mt-4 font-serif text-xl font-semibold">No books yet</p>
          <p className="mt-1 max-w-xs text-sm text-muted">
            Open a DRM-free EPUB. It stays on this device and never gets uploaded.
          </p>
          <Button variant="primary" onPress={pickFile} isPending={busy} className="mt-6">
            {busy ? 'Opening…' : 'Open an EPUB'}
          </Button>
        </Card>
      )}

      <ul className="space-y-4">
        {entries?.map(({ book, position }) => (
          <li key={book.id}>
            <Card className="flex-row gap-4 p-3">
              <button
                type="button"
                onClick={() => openBook(book.id)}
                className="w-20 shrink-0 rounded-md active:opacity-80"
                aria-label={`Open ${book.title}`}
              >
                <BookCover id={book.id} title={book.title} />
              </button>
              <div className="flex min-w-0 flex-1 flex-col py-1">
                <p className="line-clamp-2 font-serif text-lg leading-snug font-semibold">{book.title}</p>
                {book.author && <p className="mt-0.5 truncate text-sm text-muted">{book.author}</p>}
                <p className="mt-2 truncate text-xs font-medium text-gold-ink">
                  {position?.chapterLabel ? position.chapterLabel : position ? 'Started' : 'New'}
                </p>
                <div className="mt-auto flex items-center gap-2 pt-3">
                  <Button size="sm" variant="primary" onPress={() => openBook(book.id)}>
                    {position ? 'Continue reading' : 'Start reading'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    isIconOnly
                    aria-label={`Remove ${book.title}`}
                    onPress={() => setRemoving(book)}
                    className="text-muted"
                  >
                    <TrashIcon width={18} height={18} />
                  </Button>
                </div>
              </div>
            </Card>
          </li>
        ))}
      </ul>

      {/* "Are you sure?" before removing a book from this device. */}
      <AlertDialog.Backdrop isOpen={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialog.Container>
          <AlertDialog.Dialog className="sm:max-w-[400px]">
            <AlertDialog.Header>
              <AlertDialog.Icon status="danger" />
              <AlertDialog.Heading>Remove this book?</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body>
              <p>
                “{removing?.title}” and your place in it will be deleted from this device. You can add the
                file again later.
              </p>
            </AlertDialog.Body>
            <AlertDialog.Footer>
              <Button slot="close" variant="tertiary">
                Keep it
              </Button>
              <Button variant="danger" onPress={() => void confirmRemove()}>
                Remove
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </div>
  )
}
