/**
 * The reader's controls, styled after Vercel's mobile menu.
 *
 * Closed: a small pill floats at the bottom centre of the screen. Its left
 * half opens the contents list; its right half opens
 * the menu. Only the pill sits over the page, so it hides as little text as
 * possible.
 *
 * Open: a rounded panel slides up from the pill, the page behind dims, and
 * the menu button turns into an X. Tap the X, tap the dimmed page or press
 * Escape to close it.
 *
 * Why not tap-the-page-to-show-controls (Apple Books' way)? You chose this
 * pattern instead: the controls are always one tap away and never pop up by
 * accident while you scroll.
 *
 * The panel stays in the page even when closed, so it can slide out as well
 * as in. While closed it's marked `inert`: invisible to taps, the keyboard
 * and screen readers.
 *
 * The panel has two pages: the menu, and Reading settings. On the settings
 * page the dimmed backdrop gets much lighter, so you can watch the text
 * change behind the panel while you adjust it.
 */
import { Button } from '@heroui/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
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
        setView('menu')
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
        <section
          id="reader-menu"
          role="dialog"
          aria-label="Reader menu"
          data-open={open}
          inert={!open}
          className={`dock-panel mb-3 w-full max-w-md glass-strong rounded-3xl p-2 text-overlay-foreground ${open ? 'pointer-events-auto translate-y-0 opacity-100' : 'translate-y-6 opacity-0'}`}
        >
          {view === 'settings' ? (
            <>
              <div className="flex items-center gap-1 px-1 pt-1 pb-2">
                <Button
                  ref={settingsBack}
                  variant="ghost"
                  isIconOnly
                  aria-label="Back to the menu"
                  onPress={() => setView('menu')}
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
            </>
          ) : (
            <>
          <div className="flex items-center gap-3 px-3 pt-2 pb-3">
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
              bookmarkNote && (
                <span className="flex items-center gap-1 text-gold-ink" role="status">
                  {bookmarkNote === 'Added' && <CheckIcon width={16} height={16} />}
                  {bookmarkNote}
                </span>
              )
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
            onPress={() => setView('settings')}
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
            </>
          )}
        </section>

        {!open && aboveDock}

        {/* The floating pill */}
        <div className="pointer-events-auto flex items-center glass rounded-full p-1 text-overlay-foreground">
          <Button
            variant="ghost"
            onPress={() => {
              onOpenChange(false)
              onShowChapters()
            }}
            isDisabled={!chapterCount}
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
            onPress={() => onOpenChange(!open)}
            className="size-11 rounded-full"
          >
            {open ? <CloseIcon /> : <MenuIcon />}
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
