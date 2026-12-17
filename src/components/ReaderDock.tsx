/**
 * The reader's controls, styled after Vercel's mobile menu.
 *
 * Closed: a small pill floats at the bottom centre of the screen. Its left
 * half opens the contents list; its right half opens
 * the menu. Only the pill sits over the page, so it hides as little text as
 * possible.
 *
 * Open: a rounded panel springs up from the pill, the page behind dims, and
 * the menu button turns into an X. Tap the X, tap the dimmed page, press
 * Escape, or drag the panel down by its handle (or its title) to close it.
 * The movement is Motion's (components/MotionRoot.tsx): real springs, so tapping again
 * halfway through turns the panel round smoothly instead of jumping.
 *
 * Why not tap-the-page-to-show-controls (Apple Books' way)? You chose this
 * pattern instead: the controls are always one tap away and never pop up by
 * accident while you scroll.
 *
 * The panel stays in the page even when closed, so it can slide out as well
 * as in. While closed it's marked `inert`: invisible to taps, the keyboard
 * and screen readers.
 *
 * The panel has two pages: the menu, and Reading settings. Going into
 * settings slides the new page in from the right (and back from the left),
 * while the panel grows or shrinks to the new page's height. On the settings
 * page the dimmed backdrop gets much lighter, so you can watch the text
 * change behind the panel while you adjust it.
 */
import { Button } from '@heroui/react'
import { AnimatePresence, useDragControls, useReducedMotion, type PanInfo, type Variants } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { spring } from '../lib/motion'
import type { ReaderTheme } from '../lib/readerTheme'
import {
  AutoScrollIcon,
  BookmarkIcon,
  BookmarkPlusIcon,
  CheckIcon,
  ChevronLeft,
  ChevronRight,
  CloseIcon,
  LibraryIcon,
  ListIcon,
  MenuIcon,
  MoonIcon,
  SunIcon,
  TextSettingsIcon,
} from './icons'
import { Logo } from './Logo'
import { ReaderSettings } from './ReaderSettings'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  bookTitle: string
  bookAuthor?: string
  chapterNumber?: number
  chapterCount: number
  theme: ReaderTheme
  onToggleTheme: () => void
  onShowChapters: () => void
  onGoHome: () => void
  /** Passed to the settings page: you let go of a slider, so find your place again. */
  onLayoutSettled: () => void
  bookmarkCount: number
  /** Save the spot on screen. "exists" means it was already bookmarked. */
  onAddBookmark: () => Promise<'added' | 'exists' | 'failed'>
  onShowBookmarks: () => void
  onStartAutoScroll: () => void
  /** Shown just above the pill while the menu is closed (the auto scroll controls). */
  aboveDock?: ReactNode
}

export function ReaderDock({
  open,
  onOpenChange,
  bookTitle,
  bookAuthor,
  chapterNumber,
  chapterCount,
  theme,
  onToggleTheme,
  onShowChapters,
  onGoHome,
  onLayoutSettled,
  bookmarkCount,
  onAddBookmark,
  onShowBookmarks,
  onStartAutoScroll,
  aboveDock,
}: Props) {
  const menuButton = useRef<HTMLButtonElement>(null)
  const firstItem = useRef<HTMLButtonElement>(null)
  const settingsBack = useRef<HTMLButtonElement>(null)
  const [view, setView] = useState<'menu' | 'settings'>('menu')
  /** 1 going into settings, -1 coming back: which way the pages slide. */
  const [direction, setDirection] = useState<1 | -1>(1)
  /** Closed by dragging down: the panel carries on down instead of sinking back. */
  const [dragClosed, setDragClosed] = useState(false)
  const dragControls = useDragControls()
  const [pagesRef, pagesHeight] = useHeight<HTMLDivElement>()
  /** Clip the pages only while the panel changes height, so focus rings aren't cut off the rest of the time. */
  const [resizing, setResizing] = useState(false)
  /** "Reduce motion" on: the panel changes height at once (Motion already stops the sliding). */
  const reduceMotion = useReducedMotion()

  function showPage(next: 'menu' | 'settings') {
    setDirection(next === 'settings' ? 1 : -1)
    setView(next)
  }

  /** Let go after dragging the panel: far or fast enough down closes it, otherwise it springs back. */
  function handleDragEnd(_event: unknown, info: PanInfo) {
    if (info.offset.y > 80 || info.velocity.y > 500) {
      setDragClosed(true)
      onOpenChange(false)
    }
  }

  function startDrag(event: PointerEvent) {
    dragControls.start(event)
  }
  /** A short "Added" / "Already saved" note after tapping Bookmark this spot. */
  const [bookmarkNote, setBookmarkNote] = useState<string | null>(null)

  // The note fades after two seconds, and is gone next time the menu opens.
  useEffect(() => {
    if (!bookmarkNote) return
    const timer = setTimeout(() => setBookmarkNote(null), 2000)
    return () => clearTimeout(timer)
  }, [bookmarkNote])

  // Back to the menu page once the panel has finished sliding away,
  // so the next open starts at the menu.
  useEffect(() => {
    if (open) return
    const timer = setTimeout(() => setView('menu'), 350)
    return () => clearTimeout(timer)
  }, [open])

  // Move keyboard focus into the panel when it opens or changes page.
  useEffect(() => {
    if (!open) return
    ;(view === 'settings' ? settingsBack : firstItem).current?.focus()
  }, [open, view])

  // Escape: from settings back to the menu, from the menu closed.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (view === 'settings') {
        showPage('menu')
        return
      }
      onOpenChange(false)
      menuButton.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, view, onOpenChange])

  // Not "Chapter 19 of 81": the contents list also counts the title page,
  // part pages and so on, so its numbers don't match the book's own
  // chapter numbers ("Chapter 11: My People"). The top bar shows that name.
  const chapterText = 'Contents'

  return (
    <>
      {/* The dimmed page behind the open menu. Tapping it closes the menu. */}
      <div
        aria-hidden
        onClick={() => onOpenChange(false)}
        className={`dock-backdrop fixed inset-0 z-30 ${view === 'settings' ? 'bg-black/10' : 'bg-black/45'} ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      />

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        {/* The menu panel */}
        <m.section
          id="reader-menu"
          data-tour="menu-panel"
          role="dialog"
          aria-label="Reader menu"
          data-open={open}
          inert={!open}
          initial={false}
          animate={open ? 'open' : 'closed'}
          custom={dragClosed}
          variants={panelVariants}
          drag="y"
          dragListener={false}
          dragControls={dragControls}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0.05, bottom: 0.9 }}
          onDragEnd={handleDragEnd}
          // Once it has gone, forget the drag, so the next open springs up from the pill as usual.
          onAnimationComplete={(definition) => {
            if (definition === 'closed') setDragClosed(false)
          }}
          className={`mb-3 w-full max-w-md origin-bottom glass-strong rounded-3xl px-2 pb-2 text-overlay-foreground ${open ? 'pointer-events-auto' : ''}`}
        >
          {/* The grab handle: drag it down to close. Mouse and keyboard users have the X and Escape. */}
          <div aria-hidden onPointerDown={startDrag} className="flex cursor-grab touch-none justify-center pt-2 pb-1">
            <span className="h-1 w-9 rounded-full bg-muted/40" />
          </div>

          {/* The two pages. The box springs to each page's height while the pages slide. */}
          <m.div
            initial={false}
            animate={{ height: pagesHeight ?? 'auto' }}
            transition={reduceMotion ? { duration: 0 } : spring.soft}
            onAnimationStart={() => setResizing(true)}
            onAnimationComplete={() => setResizing(false)}
            className={resizing ? 'overflow-hidden' : undefined}
          >
            <div ref={pagesRef} className="relative">
          <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          {view === 'settings' ? (
            <m.div
              key="settings"
              custom={direction}
              variants={pageVariants}
              initial="enter"
              animate="center"
              exit="exit"
            >
              <div className="flex items-center gap-1 px-1 pb-2">
                <Button
                  ref={settingsBack}
                  variant="ghost"
                  isIconOnly
                  aria-label="Back to the menu"
                  onPress={() => showPage('menu')}
                  className="rounded-full"
                >
                  <ChevronLeft />
                </Button>
                <h2 className="font-serif text-base font-semibold">Reading settings</h2>
              </div>
              <div className="mx-3 mb-2 h-px bg-separator" />
              {/* Tall settings scroll inside the panel; the pill below stays put. */}
              <div className="max-h-[min(62dvh,34rem)] overflow-y-auto overscroll-contain">
                <ReaderSettings theme={theme} onLayoutSettled={onLayoutSettled} />
              </div>
            </m.div>
          ) : (
            <m.div
              key="menu"
              custom={direction}
              variants={pageVariants}
              initial="enter"
              animate="center"
              exit="exit"
            >
          {/* The book's title doubles as a second grab handle. */}
          <div onPointerDown={startDrag} className="flex touch-none items-center gap-3 px-3 pt-1 pb-3">
            <Logo width={36} height={36} className="shrink-0" />
            <div className="min-w-0">
              <p className="truncate font-serif text-base leading-tight font-semibold">{bookTitle}</p>
              {bookAuthor && <p className="truncate text-sm text-muted">{bookAuthor}</p>}
            </div>
          </div>
          <MenuDivider />
          <MenuItem
            ref={firstItem}
            icon={<ListIcon />}
            label="Contents"
            detail={chapterNumber ? `${chapterNumber} of ${chapterCount}` : undefined}
            onPress={() => {
              onOpenChange(false)
              onShowChapters()
            }}
            isDisabled={!chapterCount}
          />
          <MenuItem
            icon={<BookmarkPlusIcon />}
            label="Bookmark this spot"
            detail={
              <AnimatePresence initial={false}>
                {bookmarkNote && (
                  <m.span
                    key={bookmarkNote}
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.15 } }}
                    transition={spring.snappy}
                    className="flex items-center gap-1 text-gold-ink"
                    role="status"
                  >
                    {bookmarkNote === 'Added' && <CheckIcon width={16} height={16} />}
                    {bookmarkNote}
                  </m.span>
                )}
              </AnimatePresence>
            }
            onPress={() => {
              void onAddBookmark().then((result) =>
                setBookmarkNote(result === 'added' ? 'Added' : result === 'exists' ? 'Already saved' : 'Couldn’t save'),
              )
            }}
          />
          <MenuItem
            icon={<BookmarkIcon />}
            label="Bookmarks"
            detail={bookmarkCount ? String(bookmarkCount) : undefined}
            onPress={() => {
              onOpenChange(false)
              onShowBookmarks()
            }}
          />
          <MenuDivider />
          <MenuItem
            icon={<AutoScrollIcon />}
            label="Auto scroll"
            onPress={() => {
              onOpenChange(false)
              onStartAutoScroll()
            }}
          />
          <MenuItem
            icon={<TextSettingsIcon />}
            label="Reading settings"
            detail={<ChevronRight width={18} height={18} />}
            onPress={() => showPage('settings')}
          />
          <MenuItem
            icon={theme === 'dark' ? <SunIcon key="sun" className="icon-swap" /> : <MoonIcon key="moon" className="icon-swap" />}
            label={theme === 'dark' ? 'Light theme' : 'Dark theme'}
            onPress={onToggleTheme}
          />
          <MenuDivider />
          <MenuItem
            icon={<LibraryIcon />}
            label="Your library"
            onPress={() => {
              onOpenChange(false)
              onGoHome()
            }}
          />
            </m.div>
          )}
          </AnimatePresence>
            </div>
          </m.div>
        </m.section>

        {/* The auto scroll bar springs up above the pill, and drops away when it's turned off. */}
        <AnimatePresence mode="popLayout">
          {!open && aboveDock && (
            <m.div
              key="above-dock"
              initial={{ opacity: 0, y: 14, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.95, transition: { duration: 0.16 } }}
              transition={spring.snappy}
            >
              {aboveDock}
            </m.div>
          )}
        </AnimatePresence>

        {/* The floating pill */}
        <div className="pointer-events-auto flex items-center glass rounded-full p-1 text-overlay-foreground">
          <Button
            variant="ghost"
            onPress={() => {
              onOpenChange(false)
              onShowChapters()
            }}
            isDisabled={!chapterCount}
            data-tour="contents"
            className="h-11 rounded-full pr-4 pl-3 text-[0.9375rem] font-normal"
          >
            <ListIcon width={20} height={20} className="text-gold-graphic" />
            {chapterText}
          </Button>
          <span aria-hidden className="mx-1 h-6 w-px bg-separator" />
          <Button
            ref={menuButton}
            variant="ghost"
            isIconOnly
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="reader-menu"
            data-tour="menu"
            onPress={() => onOpenChange(!open)}
            className="size-11 rounded-full"
          >
            {/* The menu icon turns into the X (and back). Both sit in one grid cell while they swap. */}
            <span className="grid place-items-center">
              <AnimatePresence initial={false}>
                <m.span
                  key={open ? 'close' : 'menu'}
                  initial={{ opacity: 0, rotate: open ? -90 : 90, scale: 0.6 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: open ? 90 : -90, scale: 0.6, transition: { duration: 0.15 } }}
                  transition={spring.snappy}
                  className="col-start-1 row-start-1 flex"
                >
                  {open ? <CloseIcon /> : <MenuIcon />}
                </m.span>
              </AnimatePresence>
            </span>
          </Button>
        </div>
      </div>
    </>
  )
}

/**
 * A hairline between groups of menu rows. The rows stay in the same order;
 * the lines only show which belong together:
 *   where you are in the book (Contents, Bookmark this spot, Bookmarks),
 *   how the page reads (Auto scroll, Reading settings, the theme),
 *   and leaving the book (Your library).
 */
function MenuDivider() {
  return <div aria-hidden className="mx-3 my-1 h-px bg-separator" />
}

interface MenuItemProps {
  ref?: React.Ref<HTMLButtonElement>
  icon: React.ReactNode
  label: string
  detail?: React.ReactNode
  onPress: () => void
  isDisabled?: boolean
}

function MenuItem({ ref, icon, label, detail, onPress, isDisabled }: MenuItemProps) {
  return (
    <Button
      ref={ref}
      variant="ghost"
      fullWidth
      onPress={onPress}
      isDisabled={isDisabled}
      className="h-12 justify-start gap-3 rounded-2xl px-3 text-base font-normal"
    >
      <span className="text-muted">{icon}</span>
      <span className="flex-1 text-left">{label}</span>
      {detail && <span className="flex items-center text-sm text-muted tabular-nums">{detail}</span>}
    </Button>
  )
}

/**
 * The panel opening and closing. Closed, it waits just below its place,
 * see-through and a touch smaller. After a drag down it carries on down
 * instead, so it looks like you threw it away.
 */
const panelVariants: Variants = {
  open: {
    y: 0,
    opacity: 1,
    scale: 1,
    transition: { y: spring.soft, scale: spring.soft, opacity: { duration: 0.18 } },
  },
  closed: (dragClosed: boolean) => ({
    y: dragClosed ? 220 : 24,
    opacity: 0,
    scale: dragClosed ? 1 : 0.97,
    transition: {
      y: dragClosed ? { type: 'spring', stiffness: 260, damping: 32 } : spring.soft,
      scale: spring.soft,
      opacity: { duration: dragClosed ? 0.22 : 0.16 },
    },
  }),
}

/** The menu and settings pages slide sideways past each other. */
const pageVariants: Variants = {
  enter: (direction: 1 | -1) => ({ x: direction * 48, opacity: 0 }),
  center: { x: 0, opacity: 1, transition: { x: spring.soft, opacity: { duration: 0.2 } } },
  exit: (direction: 1 | -1) => ({
    x: direction * -48,
    opacity: 0,
    transition: { x: spring.soft, opacity: { duration: 0.12 } },
  }),
}

/** An element's height, kept up to date as it changes (null until measured). */
function useHeight<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [height, setHeight] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      const box = entry.borderBoxSize?.[0]
      setHeight(box ? box.blockSize : el.getBoundingClientRect().height)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, height] as const
}
