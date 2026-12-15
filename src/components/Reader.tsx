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
 * When you reach the bottom, a card offers the next chapter.
 */
import ePub, { type Book, type Location, type Rendition } from '@likecoin/epub-ts'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPositionSaver } from '../lib/positionSaver'
import { registerReaderThemes, selectReaderTheme, type ReaderTheme } from '../lib/readerTheme'
import { store, type BookRecord, type ReadingPosition } from '../lib/storage'
import { chapterForSpineIndex, flattenToc, matchSpineHref, type Chapter } from '../lib/toc'
import { goHome } from '../route'
import { ChapterSheet } from './ChapterSheet'
import { IconButton } from './IconButton'
import { ChevronLeft, ChevronRight, ListIcon, MoonIcon, SunIcon } from './icons'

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
  const [edges, setEdges] = useState({ atTop: true, atBottom: false })
  const [sheetOpen, setSheetOpen] = useState(false)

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
    const timers: number[] = []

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

    // Are we at the top or bottom of the chapter? Drives the two buttons.
    const measure = () => {
      if (!scroller) return
      const atTop = scroller.scrollTop <= 8
      const atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 32
      setEdges((prev) => (prev.atTop === atTop && prev.atBottom === atBottom ? prev : { atTop, atBottom }))
    }

    rendition.on('rendered', () => {
      if (!scroller) {
        scroller = mount.querySelector<HTMLElement>('.epub-container')
        scroller?.addEventListener('scroll', measure, { passive: true })
        if (engine.current) engine.current.scroller = scroller ?? undefined
      }
      // The chapter's height settles after fonts and images load.
      measure()
      timers.push(window.setTimeout(measure, 150), window.setTimeout(measure, 800))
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
      timers.forEach((t) => window.clearTimeout(t))
      scroller?.removeEventListener('scroll', measure)
      engine.current = null
      rendition.destroy()
      epub.destroy()
      mount.remove()
    }
  }, [book.id, data, initialPosition])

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

  const ready = status === 'ready'

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="relative z-20 flex shrink-0 items-center gap-1 border-b border-black/5 bg-white/90 px-1 pt-[env(safe-area-inset-top)] backdrop-blur-xl dark:border-white/10 dark:bg-[#121212]/90">
        <IconButton onClick={goHome} aria-label="Back to your books">
          <ChevronLeft />
        </IconButton>
        <div className="min-w-0 flex-1 py-1.5 text-center">
          <p className="truncate text-[0.9375rem] leading-tight font-semibold">
            {currentChapter?.label ?? book.title}
          </p>
          <p className="truncate text-xs leading-tight text-neutral-500 dark:text-neutral-400">{book.title}</p>
        </div>
        <IconButton onClick={() => setSheetOpen(true)} disabled={!chapters.length} aria-label="Chapters">
          <ListIcon />
        </IconButton>
        <IconButton onClick={onToggleTheme} aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}>
          {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </IconButton>
      </header>

      <main className="relative min-h-0 flex-1">
        <div ref={viewerRef} className="reader-viewer absolute inset-0" />

        {status === 'loading' && (
          <p className="absolute inset-0 grid place-items-center text-sm text-neutral-500">Opening book…</p>
        )}
        {status === 'error' && (
          <div className="absolute inset-0 grid place-items-center p-8 text-center">
            <div>
              <p className="font-serif text-lg font-semibold">Papyrus couldn’t open this book.</p>
              <button type="button" onClick={goHome} className="mt-4 font-semibold text-accent">
                Back to your books
              </button>
            </div>
          </div>
        )}

        {/* Top of a chapter: a small way back to the previous one. */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-3 flex justify-center transition duration-200 ${ready && edges.atTop && neighbours.prev ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'}`}
        >
          {neighbours.prev && (
            <button
              type="button"
              tabIndex={ready && edges.atTop ? 0 : -1}
              onClick={() => neighbours.prev && void show(neighbours.prev.href)}
              className={`flex max-w-[80%] items-center gap-1 rounded-full bg-neutral-100/95 py-1.5 pr-4 pl-2 text-sm text-neutral-700 shadow-sm active:opacity-70 dark:bg-neutral-800/95 dark:text-neutral-200 ${ready && edges.atTop ? 'pointer-events-auto' : ''}`}
            >
              <ChevronLeft width={18} height={18} />
              <span className="truncate">{neighbours.prev.label}</span>
            </button>
          )}
        </div>

        {/* Bottom of a chapter: Next chapter. */}
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-[max(env(safe-area-inset-bottom),1rem)] transition duration-300 ${ready && edges.atBottom ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'}`}
        >
          <div
            className={`mx-auto max-w-md rounded-2xl bg-white/95 p-3 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.35)] ring-1 ring-black/5 backdrop-blur-xl dark:bg-neutral-800/95 dark:ring-white/10 ${ready && edges.atBottom ? 'pointer-events-auto' : ''}`}
          >
            {neighbours.next ? (
              <>
                <p className="px-1 pb-2 text-xs tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
                  End of chapter
                </p>
                <button
                  type="button"
                  tabIndex={ready && edges.atBottom ? 0 : -1}
                  onClick={() => neighbours.next && void show(neighbours.next.href)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl bg-accent px-4 py-3 text-left font-semibold text-white active:opacity-80"
                >
                  <span className="truncate">Next: {neighbours.next.label}</span>
                  <ChevronRight width={20} height={20} className="shrink-0" />
                </button>
              </>
            ) : (
              <p className="px-1 py-2 text-center font-serif">You’ve reached the end of the book.</p>
            )}
          </div>
        </div>
      </main>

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
