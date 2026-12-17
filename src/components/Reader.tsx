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
 *
 * Version 2 adds:
 * - Reading settings: whenever they change we rebuild the book's CSS
 *   (lib/readerTheme.ts) and hand it to the engine. Changing the text size
 *   makes the chapter longer or shorter, so when you let go of a slider we
 *   jump back to the paragraph you were reading (`settleLayout`).
 * - Progress: the engine measures the whole book once in the background
 *   ("locations", see lib/progress.ts) and we keep the result, so "34%"
 *   is exact from the second time you open the book.
 *
 * Bookmarks: "Bookmark this spot" in the menu saves the CFI at the top of
 * the screen with the first words there (lib/bookmarks.ts). The Bookmarks
 * sheet lists them in reading order.
 *
 * Later additions:
 * - A back-to-top button once you've scrolled down a chapter.
 * - Auto next chapter (lib/autoNext.ts): reach the end and the next chapter
 *   opens after a 3-second countdown shown on the end-of-chapter card.
 *   Short chapters that fit on the screen, and auto scroll reaching the end,
 *   count as reaching the end too.
 * - Auto scroll (lib/autoScroll.ts): the page moves by itself. Touching the
 *   page, or opening a menu or sheet, pauses it. While it runs we ask the
 *   phone to keep the screen on (the Screen Wake Lock API).
 *
 * Flaky connections: the chapter must not care about the network. Two
 * things used to break when it blinked (see lib/resize.ts and
 * lib/fontCache.ts): the engine redrew the whole chapter when the screen
 * height changed by a few pixels, and the redrawn chapter had to download
 * its font again, which fails with no connection.
 */
import { Button, Card } from '@heroui/react'
import ePub, { EpubCFI, type Book, type Location, type Rendition } from '@likecoin/epub-ts'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { excerptAt, inBookOrder, newBookmarkId } from '../lib/bookmarks'
import { createAutoNext, type AutoNext } from '../lib/autoNext'
import { createAutoScroller, MAX_SPEED, MIN_SPEED, type AutoScroller, type AutoScrollState, type PauseReason } from '../lib/autoScroll'
import { fontCache } from '../lib/fontCache'
import { chapterSettled, snapshotChapter } from '../lib/chapterSnapshot'
import { createPageTurn } from '../lib/pageTurn'
import { createPositionSaver } from '../lib/positionSaver'
import { estimateProgress, formatPercent, LOCATION_CHARS, scrollFraction } from '../lib/progress'
import { applyReaderCss, readerCss, type ReaderTheme } from '../lib/readerTheme'
import { widthChanged } from '../lib/resize'
import { hideSplash } from '../lib/splash'
import { useTourSeen, whenSplashGone, type TourStep } from '../lib/tour'
import { backgroundFor, settingsStore, useReadingSettings } from '../lib/settings'
import { store, type Bookmark, type BookRecord, type ReadingPosition } from '../lib/storage'
import { chapterForSpineIndex, flattenToc, matchSpineHref, type Chapter } from '../lib/toc'
import { goHome } from '../route'
import { AutoScrollBar } from './AutoScrollBar'
import { BookmarkSheet } from './BookmarkSheet'
import { ChapterSheet } from './ChapterSheet'
import { ArrowUpIcon, ChevronLeft, ChevronRight } from './icons'
import { LogoLoader } from './LogoLoader'
import { ReaderDock } from './ReaderDock'
import { ScreenNotice } from './ScreenNotice'
import { Tour } from './Tour'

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
  /** Holds a still copy of the old chapter up while a chapter is swapped, so you never see the empty page in between. */
  const [pageTurn] = useState(() => createPageTurn())
  const turn = pageTurn.turn
  const engine = useRef<{ book: Book; rendition: Rendition; scroller?: HTMLElement } | null>(null)
  const settings = useReadingSettings()

  // The book's CSS, rebuilt whenever a setting or the theme changes. Fonts
  // point at in-memory copies (lib/fontCache.ts) so a chapter drawn while
  // offline still gets its font; `fontUrls` changes when copies arrive.
  const fontUrls = useSyncExternalStore(fontCache.subscribe, fontCache.resolver)
  const css = useMemo(() => readerCss(settings, theme, fontUrls), [settings, theme, fontUrls])
  const cssRef = useRef(css)

  /** The last spot the engine reported (the top of the screen), as a CFI. */
  const lastCfi = useRef<string | undefined>(initialPosition?.cfi)
  /** Where you were when you started changing a setting; we return there when you let go. */
  const anchorCfi = useRef<string | undefined>(undefined)

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [chapters, setChapters] = useState<ReaderChapter[]>([])
  const [spineIndex, setSpineIndex] = useState<number | null>(null)
  const [neighbours, setNeighbours] = useState<{ prev?: Neighbour; next?: Neighbour }>({})
  const [atTop, setAtTop] = useState(true)
  /** Scrolled far enough down the chapter to offer the back-to-top button. */
  const [scrolledDown, setScrolledDown] = useState(false)
  /** Seconds left before auto next chapter opens it, or null when not counting down. */
  const [countdown, setCountdown] = useState<number | null>(null)
  const autoNext = useRef<AutoNext | null>(null)
  /** The next chapter, for auto next (which runs outside React's render). */
  const nextHref = useRef<string | undefined>(undefined)
  /**
   * True while the chapter on its way in was opened by reading on (Next or
   * auto next). A short chapter reached that way moves on by itself with
   * auto next; one you jumped to (chapter list, bookmark) stays put.
   */
  const readingOn = useRef(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([])
  const [bookmarksOpen, setBookmarksOpen] = useState(false)
  const autoScroll = useRef<AutoScroller | null>(null)
  const [scrollState, setScrollState] = useState<{ state: AutoScrollState; reason?: PauseReason }>({ state: 'off' })
  /** How far through the book, 0 to 1. */
  const [progress, setProgress] = useState<number | undefined>(initialPosition?.progress)
  /** True once the whole book has been measured, so `progress` is exact rather than an estimate. */
  const [measured, setMeasured] = useState(false)

  // A box that lives inside the engine's scroll area, right after the
  // chapter. React draws the end-of-chapter card into it with a portal.
  // (A portal = "render this React content into that DOM node over there".)
  const [chapterEnd] = useState(() => {
    const el = document.createElement('div')
    el.className = 'chapter-end'
    return el
  })

  // Settings that move text around (not just recolour it).
  const layoutKey = [
    settings.textSize,
    settings.font,
    settings.lineHeight,
    settings.paragraphSpacing,
    settings.align,
    settings.indent,
  ].join('|')
  const layoutKeyRef = useRef(layoutKey)

  // Restyle the book when a setting or the theme changes. Declared before
  // the engine effect so the first chapter already gets the right styles.
  useEffect(() => {
    cssRef.current = css
    const current = engine.current
    if (!current) return
    if (layoutKeyRef.current !== layoutKey) {
      layoutKeyRef.current = layoutKey
      // Remember where you were before the text moves. Only the first change
      // of a burst counts (a slider sends many while you drag it).
      anchorCfi.current ??= lastCfi.current
    }
    applyReaderCss(current.rendition, css)
  }, [css, layoutKey])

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
    applyReaderCss(rendition, cssRef.current)

    // Changing chapter (lib/pageTurn.ts): copy the page as it is, and know
    // when the new chapter has its fonts.
    pageTurn.configure({
      snapshot: (area) => snapshotChapter(area, scroller ?? undefined),
      settled: () => chapterSettled(rendition.getContents().map((contents) => contents.document)),
    })

    // Only re-lay out the chapter when the screen gets wider or narrower,
    // not when it gets taller or shorter (lib/resize.ts explains why). The
    // engine calls its manager's onResized after every window resize; we
    // swap in our own check. A height change needs nothing: the scroll box
    // is sized with CSS and follows the screen by itself.
    let width = 0
    let guarded = false
    const guardResize = () => {
      const manager = rendition.manager
      if (!manager || guarded) return
      guarded = true
      width = mount.clientWidth
      manager.onResized = () => {
        if (!alive) return
        const now = mount.clientWidth
        if (!widthChanged(width, now)) return
        width = now
        manager.resize() // redraws the chapter at the same spot
      }
    }
    rendition.on('attached', guardResize)

    // The browser only splits words with hyphens ("Justify" needs that to
    // avoid big gaps) when it knows the page's language. Many books record
    // it only in their metadata, so copy it onto each chapter.
    rendition.hooks.content.register((contents: { document: Document }) => {
      const html = contents.document.documentElement
      const language = epub.packaging?.metadata?.language
      if (!html.lang && language) html.lang = language
      for (const type of ['touchstart', 'pointerdown', 'wheel'] as const) {
        contents.document.addEventListener(type, interrupt, { passive: true })
      }
    })

    const saver = createPositionSaver<ReadingPosition>((p) => store.savePosition(p), {
      isSame: (a, b) => a.cfi === b.cfi,
    })

    // Auto next chapter. It opens whatever chapter is "next" at the time it fires.
    const auto = createAutoNext({
      onCountdown: (left) => alive && setCountdown(left),
      onFire: () => {
        const href = nextHref.current
        if (!alive || !href) return
        readingOn.current = true
        turn(async () => {
          await rendition.display(href)
          scroller?.scrollTo({ top: 0 })
        }).catch(() => {
          readingOn.current = false
        })
      },
    })
    autoNext.current = auto

    // Auto scroll moves the engine's scroll box.
    const scrolling = createAutoScroller({
      getScroller: () => scroller,
      onState: (state, reason) => {
        if (!alive) return
        setScrollState({ state, reason })
        // Auto scroll reached the end: it was scrolling for you, so auto next may count down.
        if (state === 'paused' && reason === 'end') {
          measure()
          auto.arm()
        }
      },
    })
    scrolling.setSpeed(settingsStore.get().autoScrollSpeed)
    autoScroll.current = scrolling
    // Your finger on the page stops it at once. Touches on the text happen
    // inside the book's iframe, so we listen there too (below).
    const interrupt = () => scrolling.pause('touch')

    // Where are we in the chapter? At the top shows the "previous chapter"
    // pill; further down shows back-to-top; the end can start auto next.
    const measure = () => {
      if (!scroller) return
      setAtTop(scroller.scrollTop <= 8)
      setScrolledDown(scroller.scrollTop > scroller.clientHeight * 1.5)
      auto.scrolled({ top: scroller.scrollTop, height: scroller.scrollHeight, view: scroller.clientHeight })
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

    // A chapter can grow after it appears: the engine resizes its page when
    // a picture or font finishes loading (a cover page is the usual case).
    // Growing doesn't send a scroll event, so watch the sizes directly and
    // re-check where we are. Without this, auto scroll could stop at the
    // "end" of a cover before its picture loaded, and never move again.
    const sizes =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(() => {
            if (!alive) return
            measure()
            scrolling.resized()
          })
    const watchSizes = () => {
      if (!scroller || !sizes) return
      sizes.disconnect()
      for (const child of scroller.children) sizes.observe(child)
    }

    rendition.on('rendered', () => {
      guardResize() // in case 'attached' came before we listened
      if (!scroller) {
        scroller = mount.querySelector<HTMLElement>('.epub-container')
        scroller?.addEventListener('scroll', measure, { passive: true })
        for (const type of ['touchstart', 'pointerdown', 'wheel'] as const) {
          scroller?.addEventListener(type, interrupt, { passive: true })
        }
        if (engine.current) engine.current.scroller = scroller ?? undefined
      }
      placeChapterEnd()
      watchSizes()
      // A new chapter: auto next waits for you to scroll again (or, for a
      // short one you read on to, for it to settle).
      auto.chapterShown({ readOn: readingOn.current })
      readingOn.current = false
      scrolling.chapterShown() // auto scroll carries on if it only stopped at the chapter's end
      measure()
    })

    // Turn a spot in the book into "how far through", exact once measured.
    let isMeasured = false
    const progressAt = (cfi: string, spineIndex: number) => {
      if (isMeasured) {
        const exact = epub.locations.percentageFromCfi(cfi)
        if (exact !== null && Number.isFinite(exact)) return exact
      }
      const fraction = scroller ? scrollFraction(scroller.scrollTop, scroller.scrollHeight, scroller.clientHeight) : 0
      return estimateProgress(spineIndex, epub.spine.spineItems.length, fraction)
    }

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
      lastCfi.current = location.start.cfi
      const progressNow = progressAt(location.start.cfi, index)
      setProgress(progressNow)
      saver.update({
        bookId: book.id,
        cfi: location.start.cfi,
        href: location.start.href,
        chapterLabel: labelFor(index),
        progress: isMeasured ? progressNow : undefined,
        updatedAt: Date.now(),
      })
      measure()
    })

    // Measure the whole book for exact percentages: load the saved
    // measurement, or make one in the background (the engine works through
    // the book a chapter at a time, in the browser's idle moments).
    const measureBook = async () => {
      const saved = await store.getLocations(book.id)
      if (!alive) return
      if (saved && saved.chars === LOCATION_CHARS) {
        epub.locations.load(saved.data)
      } else {
        await epub.locations.generate(LOCATION_CHARS)
        if (!alive) return
        void store.saveLocations({ bookId: book.id, data: epub.locations.save(), chars: LOCATION_CHARS })
      }
      if (!alive || epub.locations.length() === 0) return
      isMeasured = true
      setMeasured(true)
      // Update the number for where you are right now.
      const cfi = lastCfi.current
      const index = epub.spine.get(cfi ?? 0)?.index ?? 0
      if (cfi) {
        const exact = progressAt(cfi, index)
        setProgress(exact)
        void store.getPosition(book.id).then((p) => {
          if (alive && p && p.cfi === cfi) void store.savePosition({ ...p, progress: exact })
        })
      }
    }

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
      if (!alive) return
      setStatus('ready')
      measureBook().catch((err) => console.warn('Could not measure the book for progress', err))
    })().catch((err) => {
      console.error(err)
      if (alive) setStatus('error')
    })

    return () => {
      alive = false
      pageTurn.configure({})
      auto.destroy()
      autoNext.current = null
      sizes?.disconnect()
      scrolling.destroy()
      autoScroll.current = null
      for (const type of ['touchstart', 'pointerdown', 'wheel'] as const) scroller?.removeEventListener(type, interrupt)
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
  }, [book.id, data, initialPosition, chapterEnd, pageTurn, turn])

  /**
   * You let go of a slider (or picked a font): the text has reflowed, so
   * jump back to the paragraph you were reading. Waits a moment for the
   * engine to finish resizing the chapter first.
   */
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const settleLayout = useCallback(() => {
    clearTimeout(settleTimer.current)
    settleTimer.current = setTimeout(() => {
      const cfi = anchorCfi.current
      anchorCfi.current = undefined
      const current = engine.current
      if (cfi && current) void current.rendition.display(cfi).catch(() => {})
    }, 250)
  }, [])
  useEffect(() => () => clearTimeout(settleTimer.current), [])

  // Keep auto next told whether it's switched on and where "next" is.
  useEffect(() => {
    nextHref.current = neighbours.next?.href
    autoNext.current?.configure({ enabled: settings.autoNextChapter, hasNext: Boolean(neighbours.next) })
  }, [settings.autoNextChapter, neighbours.next])

  // Auto scroll: keep its speed in step with your setting, and pause it
  // whenever a menu or sheet covers the page.
  useEffect(() => {
    autoScroll.current?.setSpeed(settings.autoScrollSpeed)
  }, [settings.autoScrollSpeed])
  const covered = menuOpen || sheetOpen || bookmarksOpen
  useEffect(() => {
    if (covered) autoScroll.current?.pause('menu')
  }, [covered])

  // Keep the screen on while it scrolls by itself (phones that support it;
  // the phone may still say no, e.g. in battery saver).
  const scrollingNow = scrollState.state === 'running'
  useEffect(() => {
    if (!scrollingNow || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined
    let cancelled = false
    navigator.wakeLock
      .request('screen')
      .then((l) => (cancelled ? void l.release() : (lock = l)))
      .catch(() => {})
    return () => {
      cancelled = true
      void lock?.release().catch(() => {})
    }
  }, [scrollingNow])

  const startAutoScroll = useCallback(() => autoScroll.current?.start(), [])
  const setAutoScrollSpeed = useCallback((autoScrollSpeed: number) => settingsStore.update({ autoScrollSpeed }), [])

  const backToTop = useCallback(() => {
    const scroller = engine.current?.scroller
    if (!scroller) return
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    scroller.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' })
  }, [])

  /**
   * Show a chapter. Whole chapters start at the top. The reading area fades
   * out while the engine swaps chapters (lib/pageTurn.ts), so the empty page
   * in between, with the end-of-chapter card stranded at the top, never shows.
   */
  const show = useCallback(
    (target: string) =>
      turn(async () => {
        const current = engine.current
        if (!current) return
        await current.rendition.display(target)
        if (!target.includes('#')) current.scroller?.scrollTo({ top: 0 })
      }),
    [turn],
  )

  const currentChapter = useMemo(
    () => (spineIndex === null ? undefined : chapterForSpineIndex(chapters, (c) => c.spineIndex, spineIndex)),
    [chapters, spineIndex],
  )

  // Bookmarks: load this book's, in reading order.
  const cfiCompare = useMemo(() => {
    const cfi = new EpubCFI()
    return (a: string, b: string) => cfi.compare(a, b)
  }, [])
  useEffect(() => {
    let alive = true
    void store.listBookmarks(book.id).then((list) => alive && setBookmarks(inBookOrder(list, cfiCompare)))
    return () => {
      alive = false
    }
  }, [book.id, cfiCompare])

  /** Save the spot at the top of the screen. Says "exists" if it's already bookmarked. */
  const addBookmark = useCallback(async (): Promise<'added' | 'exists' | 'failed'> => {
    const cfi = lastCfi.current
    const current = engine.current
    if (!cfi || !current) return 'failed'
    if (bookmarks.some((b) => b.cfi === cfi)) return 'exists'
    let range: Range | undefined
    try {
      range = current.rendition.getRange(cfi)
    } catch {
      range = undefined // no words to show; the bookmark still works
    }
    const mark: Bookmark = {
      id: newBookmarkId(),
      bookId: book.id,
      cfi,
      chapterLabel: currentChapter?.label,
      excerpt: excerptAt(range),
      progress: measured ? progress : undefined,
      createdAt: Date.now(),
    }
    try {
      await store.addBookmark(mark)
    } catch {
      return 'failed'
    }
    setBookmarks((list) => inBookOrder([...list, mark], cfiCompare))
    return 'added'
  }, [book.id, bookmarks, cfiCompare, currentChapter, measured, progress])

  const deleteBookmark = useCallback((mark: Bookmark) => {
    setBookmarks((list) => list.filter((b) => b.id !== mark.id))
    void store.removeBookmark(mark.id)
  }, [])

  const goToBookmark = useCallback((mark: Bookmark) => {
    setBookmarksOpen(false)
    void turn(async () => {
      await engine.current?.rendition.display(mark.cfi)
    }).catch(() => {})
  }, [turn])

  const pickChapter = useCallback(
    (chapter: ReaderChapter) => {
      setSheetOpen(false)
      show(chapter.target).catch(() => {})
    },
    [show],
  )
  const closeSheet = useCallback(() => setSheetOpen(false), [])

  const openChapters = useCallback(() => setSheetOpen(true), [])
  const ready = status === 'ready'

  // Opening Papyrus straight into a book: the loading screen stays up until
  // the book is on screen (or has failed to open), then fades.
  useEffect(() => {
    if (status !== 'loading') hideSplash()
  }, [status])

  // The reader's part of the first-run tour (lib/tour.ts): the first time a
  // book is open and on screen, or straight after "Show the tour again".
  // It waits for the loading screen and for the cover-to-page morph to
  // finish, and starts with every menu and sheet closed.
  const tourSeen = useTourSeen('reader')
  const [touring, setTouring] = useState(false)
  useEffect(() => {
    if (tourSeen || !ready) return
    let alive = true
    let timer: ReturnType<typeof setTimeout> | undefined
    void whenSplashGone().then(() => {
      if (!alive) return
      setMenuOpen(false)
      setSheetOpen(false)
      setBookmarksOpen(false)
      autoScroll.current?.pause('menu')
      timer = setTimeout(() => alive && setTouring(true), 600)
    })
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [tourSeen, ready])
  // The tour's "Make it yours" step opens the menu; every other step closes it.
  const onTourStep = useCallback((step: TourStep) => setMenuOpen(step.action === 'open-menu'), [])
  const endTour = useCallback(() => {
    setTouring(false)
    setMenuOpen(false)
  }, [])

  // The end-of-chapter card's buttons. Each stops a running countdown first,
  // so it can't open the next chapter while yours is still loading.
  const goNext = useCallback(() => {
    if (!neighbours.next) return
    autoNext.current?.cancel()
    readingOn.current = true
    show(neighbours.next.href).catch(() => {
      readingOn.current = false
    })
  }, [neighbours.next, show])
  const goPrevious = useCallback(() => {
    if (!neighbours.prev) return
    autoNext.current?.cancel()
    show(neighbours.prev.href).catch(() => {})
  }, [neighbours.prev, show])
  // Going back is the quiet option on the card: a plain text button under
  // the main one, so your eye lands on Next (or, at the end, on the library).
  const previousButton = neighbours.prev && (
    <Button
      variant="ghost"
      onPress={goPrevious}
      aria-label={`Previous chapter: ${neighbours.prev.label}`}
      className="-mx-1 h-11 min-w-0 justify-start gap-1.5 self-stretch rounded-xl px-2 text-sm font-medium text-muted"
    >
      <ChevronLeft width={18} height={18} className="shrink-0" />
      <span className="truncate">Previous: {neighbours.prev.label}</span>
    </Button>
  )

  // Your page colour (Reading settings > Page colour) for the whole reading screen.
  // Setting --background here re-colours everything inside that uses bg-background.
  const page = backgroundFor(settings, theme).page
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    const before = meta?.getAttribute('content')
    meta?.setAttribute('content', page) // the phone's status bar matches the page
    return () => {
      if (before) meta?.setAttribute('content', before)
    }
  }, [page])

  // The progress indicator in the top bar, built from your settings.
  const indicator = [
    settings.showPercent && progress !== undefined ? (measured ? '' : '~') + formatPercent(progress) : null,
    settings.showChapter && currentChapter ? `${currentChapter.number}/${chapters.length}` : null,
  ].filter(Boolean)

  return (
    <div
      className="book-page flex h-dvh flex-col overflow-hidden bg-background"
      style={{ '--background': page, backgroundColor: page } as React.CSSProperties}
    >
      {/*
        The top bar: back to the library, and where you are in the book.
        3.5rem (56px) tall, 20% taller than the first version (about 47px),
        plus the phone's notch area. The spacing grew to match: wider side
        padding and gaps, a 44px back button, and a little air between the
        chapter and book title.
      */}
      <header className="relative z-20 flex min-h-[calc(3.5rem+env(safe-area-inset-top))] shrink-0 items-center gap-2 border-b border-separator bg-background px-2 pt-[env(safe-area-inset-top)]">
        <Button
          variant="ghost"
          size="lg"
          isIconOnly
          onPress={goHome}
          aria-label="Back to your library"
          className="rounded-full"
        >
          <ChevronLeft />
        </Button>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-center">
          <p className="truncate text-[0.9375rem] leading-tight font-semibold">{currentChapter?.label ?? book.title}</p>
          <p className="truncate text-xs leading-tight text-muted">{book.title}</p>
        </div>
        {/* At least as wide as the back button, so the title stays centred. */}
        <div className="flex min-w-11 shrink-0 flex-col items-end justify-center gap-0.5 pr-1.5 text-xs leading-tight text-muted tabular-nums">
          {ready &&
            indicator.map((text) => (
              <span key={text} className="whitespace-nowrap">
                {text}
              </span>
            ))}
        </div>
        {ready && settings.showProgressBar && progress !== undefined && (
          <div
            role="progressbar"
            aria-label="Progress through the book"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            className="absolute inset-x-0 -bottom-px h-0.5"
          >
            <div
              className="h-full origin-left bg-accent transition-transform duration-500 motion-reduce:transition-none"
              style={{ transform: `scaleX(${progress})` }}
            />
          </div>
        )}
      </header>

      <main ref={pageTurn.attach} className="reader-main relative min-h-0 flex-1">
        <div ref={viewerRef} className="reader-viewer absolute inset-0" />

        {status === 'loading' && (
          <div className="absolute inset-0 grid place-items-center">
            <LogoLoader label="Opening book…" />
          </div>
        )}
        {status === 'error' && (
          <div className="absolute inset-0 grid place-items-center p-8">
            <ScreenNotice message="Papyrus couldn’t open this book." />
          </div>
        )}

        {/* Top of a chapter: a small way back to the previous one. */}
        <div
          className={`prev-pill pointer-events-none absolute inset-x-0 top-3 flex justify-center transition duration-200 motion-reduce:translate-y-0 motion-reduce:transition-opacity ${ready && atTop && neighbours.prev ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'}`}
        >
          {neighbours.prev && (
            <Button
              size="sm"
              variant="secondary"
              excludeFromTabOrder={!(ready && atTop)}
              onPress={() => neighbours.prev && show(neighbours.prev.href).catch(() => {})}
              className={`glass max-w-[80%] rounded-full pr-4 pl-2 text-overlay-foreground ${ready && atTop ? 'pointer-events-auto' : ''}`}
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
          <div className={`mx-auto max-w-[40rem] px-5 pt-4 ${scrollState.state === 'off' ? 'pb-28' : 'pb-44'}`}>
            <Card className="glass-flat gap-3 p-4">
              {neighbours.next ? (
                <>
                  {/* The card keeps the same size whether or not it's counting down:
                      "Stay here" is always there, just hidden when not needed. If the card
                      grew when the countdown started, the bottom of the page would move,
                      and that used to make the countdown flicker on and off. */}
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold tracking-wider text-gold-ink uppercase" aria-live="polite">
                      {countdown === null ? 'End of chapter' : `Next chapter in ${countdown}…`}
                    </p>
                    <Button
                      size="sm"
                      variant="tertiary"
                      onPress={() => autoNext.current?.cancel()}
                      excludeFromTabOrder={countdown === null}
                      aria-hidden={countdown === null}
                      className={`shrink-0 rounded-full ${countdown === null ? 'invisible' : ''}`}
                    >
                      Stay here
                    </Button>
                  </div>
                  {/* The way on, full width: the next chapter's name gets two lines
                      instead of being cut off after a few words. */}
                  <Button
                    variant="primary"
                    onPress={goNext}
                    className="h-auto min-h-14 w-full justify-between gap-3 rounded-2xl py-2.5 pr-3 pl-4 text-left whitespace-normal"
                  >
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-xs leading-tight font-medium opacity-80">Next chapter</span>
                      <span className="line-clamp-2 text-base leading-snug font-semibold">{neighbours.next.label}</span>
                    </span>
                    <ChevronRight width={20} height={20} className="shrink-0" />
                  </Button>
                  {previousButton}
                </>
              ) : (
                <>
                  <p className="pt-1 text-center font-serif text-lg text-balance">You’ve reached the end of the book.</p>
                  <Button variant="primary" onPress={goHome} className="h-12 w-full rounded-2xl text-base font-semibold">
                    Back to your library
                  </Button>
                  {previousButton}
                </>
              )}
            </Card>
          </div>,
          chapterEnd,
        )}

      {/* Back to the top of the chapter: bottom right, level with the pill and the same height (52px). */}
      {ready && settings.showBackToTop && (
        <div className="pointer-events-none fixed right-3 bottom-0 z-30 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
          <Button
            variant="secondary"
            isIconOnly
            aria-label="Back to the top of the chapter"
            excludeFromTabOrder={!scrolledDown || menuOpen}
            onPress={backToTop}
            className={`glass size-13 rounded-full text-overlay-foreground transition duration-200 motion-reduce:translate-y-0 motion-reduce:transition-opacity ${scrolledDown && !menuOpen ? 'pointer-events-auto translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}
          >
            <ArrowUpIcon />
          </Button>
        </div>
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
          onLayoutSettled={settleLayout}
          bookmarkCount={bookmarks.length}
          onAddBookmark={addBookmark}
          onShowBookmarks={() => setBookmarksOpen(true)}
          onStartAutoScroll={startAutoScroll}
          aboveDock={
            scrollState.state !== 'off' && (
              <AutoScrollBar
                state={scrollState.state}
                reason={scrollState.reason}
                speed={settings.autoScrollSpeed}
                minSpeed={MIN_SPEED}
                maxSpeed={MAX_SPEED}
                onPlay={startAutoScroll}
                onPause={() => autoScroll.current?.pause('you')}
                onSpeed={setAutoScrollSpeed}
                onClose={() => autoScroll.current?.stop()}
              />
            )
          }
        />
      )}

      {touring && <Tour part="reader" onStep={onTourStep} onClose={endTour} />}

      <BookmarkSheet
        open={bookmarksOpen}
        bookmarks={bookmarks}
        onPick={goToBookmark}
        onDelete={deleteBookmark}
        onClose={() => setBookmarksOpen(false)}
      />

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
