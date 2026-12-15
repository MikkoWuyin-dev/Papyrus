/**
 * The home screen: your library, most recently read first. Each book shows
 * its cover, where you are (chapter and percent, with a thin progress
 * line) and a Continue reading button that opens it at your saved spot.
 * Built from HeroUI pieces: Button, Card, Alert and AlertDialog.
 */
import { Alert, AlertDialog, Button, Card } from '@heroui/react'
import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties } from 'react'
import { bookIdFor } from '../lib/bookId'
import { readBookInfo, readCover } from '../lib/epub'
import { formatPercent } from '../lib/progress'
import type { ReaderTheme } from '../lib/readerTheme'
import { installer, useCanInstall } from '../lib/install'
import { hideSplash } from '../lib/splash'
import { forgetCover } from '../lib/coverUrls'
import { coverMorphClass } from '../lib/morph'
import { requestPersistentStorage, store, type BookRecord, type ReadingPosition } from '../lib/storage'
import { canAnimate, withViewTransition } from '../lib/viewTransition'
import { openBook } from '../route'
import { BookCover } from './BookCover'
import { InstallIcon, MoonIcon, PlusIcon, SunIcon, TrashIcon } from './icons'
import { Logo } from './Logo'

interface Entry {
  book: BookRecord
  position?: ReadingPosition
  cover?: Blob
}

/**
 * The library as last shown, kept while the app is open. Coming back from a
 * book, the library draws from this at once (the book's cover has to be on
 * screen straight away for the page-to-cover morph), then quietly re-reads
 * the device in case anything changed.
 */
let shownEntries: Entry[] | null = null

/** How long HeroUI's "Remove this book?" dialog takes to fade away. */
const DIALOG_CLOSE_MS = 220

async function loadEntries(): Promise<Entry[]> {
  const books = await store.listBooks()
  return Promise.all(
    books.map(async (book) => {
      const [position, cover] = await Promise.all([store.getPosition(book.id), store.getCover(book.id)])
      return { book, position, cover }
    }),
  )
}

/**
 * Books added by Version 1 have no cover saved yet. Look inside each of
 * those files once, one book at a time so a big library doesn't freeze
 * the phone, and tell the screen about each cover as it's found.
 */
async function fillMissingCovers(entries: Entry[], onFound: (id: string, cover: Blob) => void, isAlive: () => boolean) {
  for (const { book } of entries) {
    if (book.coverChecked || !isAlive()) continue
    const data = await store.getBookFile(book.id)
    const cover = data ? await readCover(data) : undefined
    if (!isAlive()) return
    if (cover) {
      await store.saveCover(book.id, cover)
      onFound(book.id, cover)
    }
    await store.updateBook(book.id, { coverChecked: true })
  }
}

export function Home({ theme, onToggleTheme }: { theme: ReaderTheme; onToggleTheme: () => void }) {
  const [entries, setEntries] = useState<Entry[] | null>(() => shownEntries)
  // Cards rise in only the first time the library shows, not on every return.
  const [riseIn] = useState(() => shownEntries === null)
  const list = useRef<HTMLUListElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** The book waiting for you to confirm "Remove", if any. */
  // The book the "Remove?" dialog is about. It stays set while the dialog fades
  // out, so the closing dialog doesn't flash empty quotes; `removeOpen` is what
  // opens and closes it.
  const [removing, setRemoving] = useState<BookRecord | null>(null)
  const [removeOpen, setRemoveOpen] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  // The loading screen fades once your library is read.
  useEffect(() => {
    if (entries) hideSplash()
    shownEntries = entries
  }, [entries])

  useEffect(() => {
    let alive = true
    void loadEntries().then((list) => {
      if (!alive) return
      setEntries(list)
      void fillMissingCovers(
        list,
        (id, cover) => setEntries((current) => current?.map((e) => (e.book.id === id ? { ...e, cover } : e)) ?? null),
        () => alive,
      )
    })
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
      await store.addBook({ id, title: info.title, author: info.author, coverChecked: true }, data)
      if (info.cover) await store.saveCover(id, info.cover)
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
    const id = removing.id
    setRemoveOpen(false)
    // Let the dialog finish fading first, so it isn't frozen into the
    // "before" picture of the removal animation.
    const wait = canAnimate() ? new Promise((done) => setTimeout(done, DIALOG_CLOSE_MS)) : null
    await store.removeBook(id)
    const [next] = await Promise.all([loadEntries(), wait])
    // The removed card shrinks away and the ones below spring up into the
    // gap (index.css, "list"). Each card gets its own name for this change only.
    withViewTransition('list', () => setEntries(next), window, () => nameCards(list.current))
    forgetCover(id)
  }

  const pickFile = () => fileInput.current?.click()
  const canInstall = useCanInstall()

  return (
    <div className="mx-auto min-h-dvh max-w-2xl px-5 pt-[max(env(safe-area-inset-top),1rem)] pb-16">
      <header className="flex items-center gap-2 py-2">
        <Logo width={40} height={40} className="-ml-1" />
        <span className="font-serif text-xl font-semibold tracking-tight">Papyrus</span>
        <div className="ml-auto flex items-center gap-1">
          {canInstall && (
            <Button
              variant="ghost"
              isIconOnly
              onPress={() => void installer.install()}
              aria-label="Install Papyrus on this device"
              className="rounded-full"
            >
              <InstallIcon />
            </Button>
          )}
          <Button
            variant="ghost"
            isIconOnly
            onPress={onToggleTheme}
            aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
            className="rounded-full"
          >
            {theme === 'dark' ? <SunIcon key="sun" className="icon-swap" /> : <MoonIcon key="moon" className="icon-swap" />}
          </Button>
          <Button variant="primary" onPress={pickFile} isPending={busy} className="rounded-full">
            {!busy && <PlusIcon width={18} height={18} />}
            {busy ? 'Opening…' : 'Add book'}
          </Button>
        </div>
      </header>

      <h1 className="mt-6 mb-6 font-serif text-3xl leading-tight font-bold">Your library</h1>

      <input
        ref={fileInput}
        type="file"
        accept=".epub,application/epub+zip"
        className="hidden"
        onChange={handleFile}
      />

      {error && (
        <Alert status="danger" className="rise-in mb-6">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Couldn’t add that book</Alert.Title>
            <Alert.Description>{error}</Alert.Description>
          </Alert.Content>
        </Alert>
      )}

      {entries && entries.length === 0 && (
        <Card className="rise-in mt-10 items-center gap-0 px-6 py-10 text-center">
          <Logo width={72} height={72} />
          <p className="mt-4 font-serif text-xl font-semibold">No books yet</p>
          <p className="mt-1 max-w-xs text-sm text-muted">
            Add a DRM-free EPUB file. It stays on this device and never gets uploaded.
          </p>
          <Button variant="primary" onPress={pickFile} isPending={busy} className="mt-6">
            {busy ? 'Opening…' : 'Add your first book'}
          </Button>
        </Card>
      )}

      <ul ref={list} className="space-y-4">
        {entries?.map(({ book, position, cover }, index) => (
          // Books rise into place one after another when the library first shows.
          <li
            key={book.id}
            data-card-id={book.id}
            className={riseIn ? 'rise-in' : undefined}
            style={{ '--i': Math.min(index, 6) } as CSSProperties}
          >
            <Card className="flex-row gap-4 p-3">
              <button
                type="button"
                onClick={() => openBook(book.id)}
                data-cover-id={book.id}
                className={`press ${coverMorphClass(book.id)} w-20 shrink-0 self-start rounded-md outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:opacity-80`}
                aria-label={`Open ${book.title}`}
              >
                <BookCover id={book.id} title={book.title} image={cover} />
              </button>
              <div className="flex min-w-0 flex-1 flex-col py-1">
                <p className="line-clamp-2 font-serif text-lg leading-snug font-semibold">{book.title}</p>
                {book.author && <p className="mt-0.5 truncate text-sm text-muted">{book.author}</p>}
                <ReadingProgress position={position} />
                <div className="mt-auto flex items-center gap-2 pt-3">
                  <Button variant="primary" onPress={() => openBook(book.id)}>
                    {position ? 'Continue reading' : 'Start reading'}
                  </Button>
                  <Button
                    variant="ghost"
                    isIconOnly
                    aria-label={`Remove ${book.title}`}
                    onPress={() => {
                      setRemoving(book)
                      setRemoveOpen(true)
                    }}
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
      <AlertDialog.Backdrop isOpen={removeOpen} onOpenChange={setRemoveOpen}>
        <AlertDialog.Container>
          <AlertDialog.Dialog className="glass-strong sm:max-w-[400px]">
            <AlertDialog.Header>
              <AlertDialog.Icon status="danger" />
              <AlertDialog.Heading className="font-serif text-lg font-semibold">Remove this book?</AlertDialog.Heading>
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

/** Gives each book card its own name for the removal animation; returns the tidy-up. */
function nameCards(list: HTMLUListElement | null) {
  const cards = [...(list?.querySelectorAll<HTMLElement>('[data-card-id]') ?? [])]
  for (const card of cards) {
    card.style.viewTransitionName = `book-card-${(card.dataset.cardId ?? '').replace(/[^\w-]/g, '')}`
  }
  return () => {
    for (const card of cards) card.style.viewTransitionName = ''
  }
}

/** "Chapter 12 · 34%" and a thin line that fills as you read. */
function ReadingProgress({ position }: { position?: ReadingPosition }) {
  const label = position?.chapterLabel ?? (position ? 'Started' : 'New')
  const progress = position?.progress
  return (
    <div className="mt-2">
      <p className="flex gap-1.5 text-xs font-medium text-gold-ink">
        <span className="truncate">{label}</span>
        {progress !== undefined && <span className="shrink-0 tabular-nums">· {formatPercent(progress)}</span>}
      </p>
      {progress !== undefined && (
        <div
          role="progressbar"
          aria-label="Progress through the book"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          className="mt-1.5 h-1 overflow-hidden rounded-full bg-default"
        >
          {/* Fills in from the left when the library shows (index.css, .fill-in). */}
          <div className="fill-in h-full origin-left rounded-full bg-accent" style={{ transform: `scaleX(${progress})` }} />
        </div>
      )}
    </div>
  )
}
