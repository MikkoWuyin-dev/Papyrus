/**
 * The home screen: your library, most recently read first.
 *
 * The book you're reading now sits on top, large, with the one big
 * Continue reading button. Your other books follow as a list (cover, where
 * you are, a smaller button) or a grid of covers: the switch beside "More
 * books" flips between them and is remembered on this device. Tapping any
 * cover opens that book at your saved spot.
 * Built from HeroUI pieces: Button, Card, ToggleButtonGroup, Alert and AlertDialog.
 *
 * Removing a book uses Motion (components/MotionRoot.tsx): the card shrinks away and
 * the books below glide up into the gap. Remove two in a row and the second
 * picks up from wherever the first left things, with nothing snapping.
 */
import { Alert, AlertDialog, Button, Card, ToggleButton, ToggleButtonGroup } from '@heroui/react'
import { AnimatePresence, type Variants } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties } from 'react'
import { bookIdFor } from '../lib/bookId'
import { readBookInfo, readCover } from '../lib/epub'
import { formatPercent } from '../lib/progress'
import type { ReaderTheme } from '../lib/readerTheme'
import { installer, useCanInstall } from '../lib/install'
import { hideSplash } from '../lib/splash'
import { forgetCover } from '../lib/coverUrls'
import { coverMorphClass } from '../lib/morph'
import { libraryViewStore, splitLibrary, useLibraryView, type LibraryView } from '../lib/libraryView'
import { requestPersistentStorage, store, type BookRecord, type ReadingPosition } from '../lib/storage'
import { prefersReducedMotion, spring } from '../lib/motion'
import { withViewTransition } from '../lib/viewTransition'
import { openBook } from '../route'
import { useTourSeen, whenSplashGone } from '../lib/tour'
import { BookCover } from './BookCover'
import { GridIcon, InstallIcon, ListIcon, MoonIcon, PlusIcon, SunIcon, TrashIcon } from './icons'
import { Logo } from './Logo'
import { Tour } from './Tour'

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
  // Switching between list and grid turns it off, so the books don't rise in again.
  const [riseIn, setRiseIn] = useState(() => shownEntries === null)
  const shelf = useRef<HTMLDivElement>(null)
  const view = useLibraryView()
  const { current, rest } = splitLibrary(entries ?? [])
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
    // Let the dialog finish fading first, so you see the card go.
    const wait = prefersReducedMotion() ? null : new Promise((done) => setTimeout(done, DIALOG_CLOSE_MS))
    await store.removeBook(id)
    const [next] = await Promise.all([loadEntries(), wait])
    // The removed card shrinks away and the ones below glide up into the
    // gap (cardMotion below).
    setEntries(next)
    // The cover picture stays until the card has finished leaving.
    setTimeout(() => forgetCover(id), 600)
  }

  function askRemove(book: BookRecord) {
    setRemoving(book)
    setRemoveOpen(true)
  }

  /**
   * List ↔ grid. Each cover flies from its old spot to its new one while the
   * text cross-fades (index.css, "list"). Covers keep their shape, so only
   * they move; stretching whole rows into grid cells would smear the text.
   */
  function switchView(next: LibraryView) {
    withViewTransition(
      'list',
      () => {
        setRiseIn(false)
        libraryViewStore.set(next)
      },
      window,
      () => nameCovers(shelf.current),
    )
  }

  const pickFile = () => fileInput.current?.click()
  const canInstall = useCanInstall()

  // The first-run tour (lib/tour.ts): once your library has loaded and the
  // loading screen has finished, unless you've already seen or skipped it.
  const tourSeen = useTourSeen('library')
  const [touring, setTouring] = useState(false)
  const libraryLoaded = entries !== null
  useEffect(() => {
    if (tourSeen || !libraryLoaded) return
    let alive = true
    void whenSplashGone().then(() => {
      // A short breath after the loading screen fades, so the library shows first.
      setTimeout(() => alive && setTouring(true), 350)
    })
    return () => {
      alive = false
    }
  }, [tourSeen, libraryLoaded])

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
              data-tour="install"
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
            data-tour="theme"
            className="rounded-full"
          >
            {theme === 'dark' ? <SunIcon key="sun" className="icon-swap" /> : <MoonIcon key="moon" className="icon-swap" />}
          </Button>
          <Button variant="primary" onPress={pickFile} isPending={busy} className="rounded-full" data-tour="add-book">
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

      {entries && entries.length > 0 && (
        <div ref={shelf}>
          <AnimatePresence initial={false} mode="popLayout">
          {current && (
            <m.section
              key="reading-now"
              layout="position"
              transition={spring.soft}
              exit={{ opacity: 0, transition: { duration: 0.2 } }}
              aria-labelledby="reading-now"
              className="mb-10"
            >
              <h2 id="reading-now" className="mb-3 font-serif text-lg font-semibold">
                Reading now
              </h2>
              {/* When this book is removed, the next one takes its place: the old card shrinks away, the new one grows in. */}
              <AnimatePresence initial={false} mode="popLayout">
              <m.div
                key={current.book.id}
                data-card-id={current.book.id}
                variants={cardMotion}
                initial="enter"
                animate="shown"
                exit="leave"
                className={riseIn ? 'rise-in' : undefined}
              >
                <Card className="flex-row gap-5 p-4">
                  <CoverButton id={current.book.id} title={current.book.title} cover={current.cover} className="w-28" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className="line-clamp-3 font-serif text-xl leading-snug font-semibold text-balance">
                      {current.book.title}
                    </p>
                    {current.book.author && <p className="mt-1 truncate text-sm text-muted">{current.book.author}</p>}
                    <ReadingProgress position={current.position} animate={riseIn} />
                    <div className="mt-auto flex items-center gap-1 pt-4">
                      <Button variant="primary" onPress={() => openBook(current.book.id)}>
                        Continue reading
                      </Button>
                      <RemoveButton title={current.book.title} onPress={() => askRemove(current.book)} className="ml-auto" />
                    </div>
                  </div>
                </Card>
              </m.div>
              </AnimatePresence>
            </m.section>
          )}
          </AnimatePresence>

          {rest.length > 0 && (
            <m.section layout="position" transition={spring.soft} aria-labelledby="more-books">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 id="more-books" className="font-serif text-lg font-semibold">
                  {current ? 'More books' : 'All books'}{' '}
                  <span className="ml-1 font-sans text-sm font-medium text-muted tabular-nums">{rest.length}</span>
                </h2>
                {/* List or grid. Your choice is remembered on this device (lib/libraryView.ts). */}
                <ToggleButtonGroup
                  aria-label="Show books as"
                  data-tour="library-view"
                  selectionMode="single"
                  disallowEmptySelection
                  selectedKeys={[view]}
                  onSelectionChange={(keys) => {
                    const [next] = [...keys] as LibraryView[]
                    if (next && next !== view) switchView(next)
                  }}
                >
                  <ToggleButton id="list" isIconOnly aria-label="List">
                    <ListIcon width={18} height={18} />
                  </ToggleButton>
                  <ToggleButton id="grid" isIconOnly aria-label="Grid">
                    <ToggleButtonGroup.Separator />
                    <GridIcon width={18} height={18} />
                  </ToggleButton>
                </ToggleButtonGroup>
              </div>

              {view === 'list' ? (
                <ul key="list" className="relative">
                  <AnimatePresence initial={false} mode="popLayout">
                  {rest.map(({ book, position, cover }, index) => (
                    // Books rise into place one after another when the library first shows.
                    // The hairline between books is the top border of every book but the first.
                    <m.li
                      key={book.id}
                      data-card-id={book.id}
                      layout="position"
                      variants={cardMotion}
                      initial="enter"
                      animate="shown"
                      exit="leave"
                      className={`flex gap-4 ${index === 0 ? 'pt-1 pb-4' : 'border-t border-separator py-4'} ${riseIn ? 'rise-in' : ''}`}
                      style={{ '--i': Math.min(index + 1, 6) } as CSSProperties}
                    >
                      <CoverButton id={book.id} title={book.title} cover={cover} className="w-16" />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <p className="line-clamp-2 font-serif text-base leading-snug font-semibold">{book.title}</p>
                        {book.author && <p className="mt-0.5 truncate text-sm text-muted">{book.author}</p>}
                        <ReadingProgress position={position} animate={riseIn} />
                        <div className="mt-auto flex items-center gap-1 pt-2.5">
                          <Button variant="secondary" size="sm" onPress={() => openBook(book.id)}>
                            {position?.progress ? 'Continue reading' : 'Start reading'}
                          </Button>
                          <RemoveButton title={book.title} onPress={() => askRemove(book)} className="ml-auto" />
                        </div>
                      </div>
                    </m.li>
                  ))}
                  </AnimatePresence>
                </ul>
              ) : (
                <ul key="grid" className="relative grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4">
                  <AnimatePresence initial={false} mode="popLayout">
                  {rest.map(({ book, position, cover }, index) => (
                    <m.li
                      key={book.id}
                      data-card-id={book.id}
                      layout="position"
                      variants={cardMotion}
                      initial="enter"
                      animate="shown"
                      exit="leave"
                      className={`flex min-w-0 flex-col ${riseIn ? 'rise-in' : ''}`}
                      style={{ '--i': Math.min(index + 1, 6) } as CSSProperties}
                    >
                      <CoverButton id={book.id} title={book.title} cover={cover} className="w-full" />
                      <p className="mt-2.5 line-clamp-2 font-serif text-sm leading-snug font-semibold">{book.title}</p>
                      <div className="mt-auto flex items-end gap-1">
                        <div className="min-w-0 flex-1">
                          {book.author && <p className="mt-0.5 truncate text-xs text-muted">{book.author}</p>}
                          <ReadingProgress position={position} animate={riseIn} compact />
                        </div>
                        <RemoveButton title={book.title} onPress={() => askRemove(book)} className="-mr-2 -mb-2" />
                      </div>
                    </m.li>
                  ))}
                  </AnimatePresence>
                </ul>
              )}
            </m.section>
          )}
        </div>
      )}

      {touring && <Tour part="library" onClose={() => setTouring(false)} />}

      {/* "Are you sure?" before removing a book from this device. */}
      <AlertDialog.Backdrop isOpen={removeOpen} onOpenChange={setRemoveOpen}>
        <AlertDialog.Container>
          <AlertDialog.Dialog className="glass-strong sm:max-w-[400px]">
            <AlertDialog.Header>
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

/**
 * A book card arriving or leaving. Leaving, it shrinks a little and fades;
 * the cards after it glide into the gap at the same time (their `layout`).
 */
const cardMotion: Variants = {
  enter: { opacity: 0, scale: 0.94 },
  shown: { opacity: 1, scale: 1, transition: spring.soft },
  leave: { opacity: 0, scale: 0.9, transition: { duration: 0.22, ease: [0.2, 0.7, 0.2, 1] } },
}

/** Gives each cover its own name for the list ↔ grid switch; returns the tidy-up. */
function nameCovers(shelf: HTMLElement | null) {
  return nameEach(shelf, '[data-cover-id]', (el) => `book-cover-${el.dataset.coverId ?? ''}`)
}

function nameEach(root: HTMLElement | null, selector: string, nameFor: (el: HTMLElement) => string) {
  const els = [...(root?.querySelectorAll<HTMLElement>(selector) ?? [])]
  for (const el of els) el.style.viewTransitionName = nameFor(el).replace(/[^\w-]/g, '')
  return () => {
    for (const el of els) el.style.viewTransitionName = ''
  }
}

/** A book's cover as a button that opens it. It also takes part in the cover-to-page morph (lib/morph.ts). */
function CoverButton({ id, title, cover, className }: { id: string; title: string; cover?: Blob; className: string }) {
  return (
    <button
      type="button"
      onClick={() => openBook(id)}
      data-cover-id={id}
      className={`press ${coverMorphClass(id)} ${className} shrink-0 self-start rounded-md outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background active:opacity-80`}
      aria-label={`Open ${title}`}
    >
      <BookCover id={id} title={title} image={cover} />
    </button>
  )
}

/** The bin button. Kept apart from the reading button so a slip of the thumb doesn't hit it. */
function RemoveButton({ title, onPress, className = '' }: { title: string; onPress: () => void; className?: string }) {
  return (
    <Button variant="ghost" isIconOnly aria-label={`Remove ${title}`} onPress={onPress} className={`text-muted ${className}`}>
      <TrashIcon width={18} height={18} />
    </Button>
  )
}

/**
 * "Chapter 12 · 34%" and a thin line that fills as you read. `compact` (the
 * grid) drops the chapter name, which has no room there.
 */
function ReadingProgress({
  position,
  animate,
  compact = false,
}: {
  position?: ReadingPosition
  animate: boolean
  compact?: boolean
}) {
  const progress = position?.progress
  const label = compact && progress !== undefined ? null : (position?.chapterLabel ?? (position ? 'Started' : 'New'))
  return (
    <div className={compact ? 'mt-1.5' : 'mt-2'}>
      <p className="flex gap-1.5 text-xs font-medium text-gold-ink">
        {label && <span className="truncate">{label}</span>}
        {progress !== undefined && (
          <span className="shrink-0 tabular-nums">
            {label && '· '}
            {formatPercent(progress)}
          </span>
        )}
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
          <div
            className={`${animate ? 'fill-in ' : ''}h-full origin-left rounded-full bg-accent`}
            style={{ transform: `scaleX(${progress})` }}
          />
        </div>
      )}
    </div>
  )
}
