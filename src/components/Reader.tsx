/**
 * The reading screen.
 *
 * How the pieces fit (think of a film projector):
 * - The engine (epub.ts) is the projector. It unzips the book and shows one
 *   chapter inside an iframe in the `viewerRef` box.
 * - This component is the remote control around it: the header, the
 *   chapter list and the Previous/Next chapter buttons.
 * - We create the projector once per book and keep it in a ref
 *   (`engine`), not in state, so React re-renders never rebuild it.
 *
 * Flow is "scrolled-doc": one chapter at a time, scrolling down through it.
 * Right after the chapter's last line comes a card that offers the next
 * chapter. It's part of the page (it scrolls with the text), not floating
 * over it, so it never hides the last lines. See `chapterEnd` below.
 */
import { Button, Card, Spinner } from '@heroui/react'
import ePub, { type Book, type Location, type Rendition } from '@likecoin/epub-ts'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { createPositionSaver } from '../lib/positionSaver'
import { registerReaderThemes, selectReaderTheme, type ReaderTheme } from '../lib/readerTheme'
import { store, type BookRecord, type ReadingPosition } from '../lib/storage'
import { chapterForSpineIndex, flattenToc, matchSpineHref, type Chapter } from '../lib/toc'
import { goHome } from '../route'
import { ChapterSheet } from './ChapterSheet'
import { ChevronLeft, ChevronRight } from './icons'
import { ReaderDock } from './ReaderDock'

/** A TOC chapter we've matched to a file in the book. */
export interface ReaderChapter extends Chapter {
  /** Position of its file in the book's reading order (the "spine"). */
  spineIndex: number
  /** What we hand the engine to go there, e.g. "Text/ch3.xhtml#start". */
  target: string
}

interface Neighbour {
  href: string
  label: string
}

interface Props {
  book: BookRecord
  data: ArrayBuffer
  initialPosition?: ReadingPosition
  theme: ReaderTheme
  onToggleTheme: () => void
}

export function Reader({ book, data, initialPosition, theme, onToggleTheme }: Props) {
  const viewerRef = useRef<HTMLDivElement>(null)
  const engine = useRef<{ book: Book; rendition: Rendition; scroller?: HTMLElement } | null>(null)
  const themeRef = useRef(theme)

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [chapters, setChapters] = useState<ReaderChapter[]>([])
  const [spineIndex, setSpineIndex] = useState<number | null>(null)
  const [neighbours, setNeighbours] = useState<{ prev?: Neighbour; next?: Neighbour }>({})
  const [atTop, setAtTop] = useState(true)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  // A box that lives inside the engine's scroll area, right after the
  // chapter. React draws the end-of-chapter card into it with a portal.
  // (A portal = "render this React content into that DOM node over there".)
  const [chapterEnd] = useState(() => {
    const el = document.createElement('div')
    el.className = 'chapter-end'
    return el
  })

  // Switch the book's colours when the theme changes. Declared before the
  // engine effect so the first chapter already gets the right theme.
  useEffect(() => {
    themeRef.current = theme
    if (engine.current) selectReaderTheme(engine.current.rendition, theme)
  }, [theme])

  // Start the engine for this book, and shut it down when we leave.
  useEffect(() => {
    const host = viewerRef.current
    if (!host) return

    // A fresh box per run. In development React runs effects twice
    // (Strict Mode); a fresh box means a half-started first copy can never
    // leave a second book on screen.
    const mount = document.createElement('div')
    mount.style.height = '100%'
    host.appendChild(mount)

    let alive = true
    let chapterList: ReaderChapter[] = []
    let scroller: HTMLElement | null = null

    const epub = ePub(data)
    const rendition = epub.renderTo(mount, {
      width: '100%',
      height: '100%',
      flow: 'scrolled-doc', // one chapter at a time, scroll within it
      spread: 'none',
      allowScriptedContent: false, // books can't run JavaScript
    })
    engine.current = { book: epub, rendition }
    registerReaderThemes(rendition)
    selectReaderTheme(rendition, themeRef.current)

    const saver = createPositionSaver<ReadingPosition>((p) => store.savePosition(p), {
      isSame: (a, b) => a.cfi === b.cfi,
    })

    // Are we at the top of the chapter? Shows the "previous chapter" pill.
    const measure = () => {
      if (scroller) setAtTop(scroller.scrollTop <= 8)
    }

    // The engine puts each chapter in its own box inside `scroller` and
    // adds new boxes at the end. Moving our end-of-chapter box to the end
    // again after every chapter keeps it below the text.
    //
    // Why not just leave room at the bottom of the chapter page instead?
    // We tried (v1 gave the page 10rem of bottom padding), but the engine
    // sizes each page to where the last line of text ends, so that padding
    // was cut off and the old floating card covered the last lines.
    const placeChapterEnd = () => {
      if (scroller && scroller.lastElementChild !== chapterEnd) scroller.appendChild(chapterEnd)
    }

    rendition.on('rendered', () => {
      if (!scroller) {
        scroller = mount.querySelector<HTMLElement>('.epub-container')
        scroller?.addEventListener('scroll', measure, { passive: true })
        if (engine.current) engine.current.scroller = scroller ?? undefined
      }
      placeChapterEnd()
      measure()
    })

    const labelFor = (index: number | undefined) =>
      index === undefined ? undefined : chapterForSpineIndex(chapterList, (c) => c.spineIndex, index)?.label

    rendition.on('relocated', (location: Location) => {
      if (!alive) return
      const index = location.start.index
      setSpineIndex(index)

      const section = epub.spine.get(index)
      const prev = section?.prev?.()
      const next = section?.next?.()
      setNeighbours({
        prev: prev?.href ? { href: prev.href, label: labelFor(prev.index) ?? 'Previous chapter' } : undefined,
        next: next?.href ? { href: next.href, label: labelFor(next.index) ?? 'Next chapter' } : undefined,
      })

      placeChapterEnd()
      saver.update({
        bookId: book.id,
        cfi: location.start.cfi,
        href: location.start.href,
        chapterLabel: labelFor(index),
        updatedAt: Date.now(),
      })
      measure()
    })

    // Save straight away when the tab is hidden or closed.
    const flush = () => void saver.flush()
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)

    void (async () => {
      const navigation = await epub.loaded.navigation
      await epub.loaded.spine
      const spineHrefs = epub.spine.spineItems.map((s) => s.href ?? '')

      for (const chapter of flattenToc(navigation.toc)) {
        const href = matchSpineHref(chapter.href, spineHrefs)
        const index = href ? epub.spine.get(href)?.index : undefined
        if (!href || index === undefined) continue // TOC entry points nowhere we can show
        const hash = chapter.href.indexOf('#')
        chapterList.push({
          ...chapter,
          number: chapterList.length + 1,
          spineIndex: index,
          target: hash === -1 ? href : href + chapter.href.slice(hash),
        })
      }
      if (!alive) return
      setChapters(chapterList)

      try {
        // Resume at the saved spot (the CFI "GPS pin"), or the start.
        await rendition.display(initialPosition?.cfi || undefined)
      } catch (err) {
        console.warn('Saved position could not be restored, starting from the beginning', err)
        if (alive) await rendition.display()
      }
      if (alive) setStatus('ready')
    })().catch((err) => {
      console.error(err)
      if (alive) setStatus('error')
    })

    return () => {
      alive = false
      void saver.flush()
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
      scroller?.removeEventListener('scroll', measure)
      engine.current = null
      rendition.destroy()
      epub.destroy()
      chapterEnd.remove()
      mount.remove()
    }
  }, [book.id, data, initialPosition, chapterEnd])

  /** Show a chapter. Whole chapters start at the top. */
  const show = useCallback(async (target: string) => {
    const current = engine.current
    if (!current) return
    await current.rendition.display(target)
    if (!target.includes('#')) current.scroller?.scrollTo({ top: 0 })
  }, [])

  const currentChapter = useMemo(
    () => (spineIndex === null ? undefined : chapterForSpineIndex(chapters, (c) => c.spineIndex, spineIndex)),
    [chapters, spineIndex],
  )

  const pickChapter = useCallback(
    (chapter: ReaderChapter) => {
      setSheetOpen(false)
      void show(chapter.target)
    },
    [show],
  )
  const closeSheet = useCallback(() => setSheetOpen(false), [])

  const openChapters = useCallback(() => setSheetOpen(true), [])
  const ready = status === 'ready'

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      {/* A slim top bar: back to the library, and where you are in the book. */}
      <header className="relative z-20 flex shrink-0 items-center gap-1 border-b border-separator bg-background/90 px-1 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <Button variant="ghost" isIconOnly onPress={goHome} aria-label="Back to your library" className="rounded-full">
          <ChevronLeft />
        </Button>
        <div className="min-w-0 flex-1 py-1.5 pr-10 text-center">
          <p className="truncate text-[0.9375rem] leading-tight font-semibold">{currentChapter?.label ?? book.title}</p>
          <p className="truncate text-xs leading-tight text-muted">{book.title}</p>
        </div>
      </header>

      <main className="relative min-h-0 flex-1">
        <div ref={viewerRef} className="reader-viewer absolute inset-0" />

        {status === 'loading' && (
          <div className="absolute inset-0 grid place-items-center">
            <div className="flex flex-col items-center gap-3 text-sm text-muted">
              <Spinner color="accent" />
              Opening book…
            </div>
          </div>
        )}
        {status === 'error' && (
          <div className="absolute inset-0 grid place-items-center p-8 text-center">
            <div>
              <p className="font-serif text-lg font-semibold">Papyrus couldn’t open this book.</p>
              <Button variant="primary" onPress={goHome} className="mt-4">
                Back to your library
              </Button>
            </div>
          </div>
        )}

        {/* Top of a chapter: a small way back to the previous one. */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-3 flex justify-center transition duration-200 ${ready && atTop && neighbours.prev ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'}`}
        >
          {neighbours.prev && (
            <Button
              size="sm"
              variant="secondary"
              excludeFromTabOrder={!(ready && atTop)}
              onPress={() => neighbours.prev && void show(neighbours.prev.href)}
              className={`max-w-[80%] rounded-full bg-overlay/95 pr-4 pl-2 shadow-overlay ${ready && atTop ? 'pointer-events-auto' : ''}`}
            >
              <ChevronLeft width={18} height={18} />
              <span className="truncate">{neighbours.prev.label}</span>
            </Button>
          )}
        </div>
      </main>

      {/* End of chapter: drawn into the engine's scroll box, just below the text. */}
      {ready &&
        createPortal(
          <div className="mx-auto max-w-[40rem] px-5 pt-4 pb-28">
            <Card className="gap-3 p-4">
              {neighbours.next ? (
                <>
                  <p className="text-xs font-semibold tracking-wider text-gold-ink uppercase">End of chapter</p>
                  <Button
                    variant="primary"
                    fullWidth
                    onPress={() => neighbours.next && void show(neighbours.next.href)}
                    className="h-12 justify-between rounded-2xl px-4 text-base font-semibold"
                  >
                    <span className="truncate">Next: {neighbours.next.label}</span>
                    <ChevronRight width={20} height={20} className="shrink-0" />
                  </Button>
                </>
              ) : (
                <p className="py-1 text-center font-serif text-lg">You’ve reached the end of the book.</p>
              )}
            </Card>
          </div>,
          chapterEnd,
        )}

      {ready && (
        <ReaderDock
          open={menuOpen}
          onOpenChange={setMenuOpen}
          bookTitle={book.title}
          bookAuthor={book.author}
          chapterNumber={currentChapter?.number}
          chapterCount={chapters.length}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onShowChapters={openChapters}
          onGoHome={goHome}
        />
      )}

      <ChapterSheet
        open={sheetOpen}
        chapters={chapters}
        currentNumber={currentChapter?.number}
        onPick={pickChapter}
        onClose={closeSheet}
      />
    </div>
  )
}
