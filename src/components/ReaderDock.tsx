/**
 * The reader's controls, styled after Vercel's mobile menu.
 *
 * Closed: a small pill floats at the bottom centre of the screen. Its left
 * half jumps to the chapter list ("Chapter 12 of 40"); its right half opens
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
 */
import { Button } from '@heroui/react'
import { useEffect, useRef } from 'react'
import type { ReaderTheme } from '../lib/readerTheme'
import { CloseIcon, LibraryIcon, ListIcon, MenuIcon, MoonIcon, SunIcon } from './icons'
import { Logo } from './Logo'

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
}: Props) {
  const menuButton = useRef<HTMLButtonElement>(null)
  const firstItem = useRef<HTMLButtonElement>(null)

  // Move keyboard focus into the menu when it opens, and close it with Escape.
  useEffect(() => {
    if (!open) return
    firstItem.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      onOpenChange(false)
      menuButton.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onOpenChange])

  const chapterText =
    chapterNumber && chapterCount ? `Chapter ${chapterNumber} of ${chapterCount}` : 'Chapters'

  return (
    <>
      {/* The dimmed page behind the open menu. Tapping it closes the menu. */}
      <div
        aria-hidden
        onClick={() => onOpenChange(false)}
        className={`dock-backdrop fixed inset-0 z-30 bg-black/45 ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      />

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        {/* The menu panel */}
        <section
          id="reader-menu"
          role="dialog"
          aria-label="Reader menu"
          data-open={open}
          inert={!open}
          className={`dock-panel mb-3 w-full max-w-md rounded-3xl border border-border bg-overlay p-2 text-overlay-foreground shadow-overlay ${open ? 'pointer-events-auto translate-y-0 opacity-100' : 'translate-y-6 opacity-0'}`}
        >
          <div className="flex items-center gap-3 px-3 pt-2 pb-3">
            <Logo width={36} height={36} className="shrink-0" />
            <div className="min-w-0">
              <p className="truncate font-serif text-base leading-tight font-semibold">{bookTitle}</p>
              {bookAuthor && <p className="truncate text-sm text-muted">{bookAuthor}</p>}
            </div>
          </div>
          <div className="mx-3 mb-1 h-px bg-separator" />

          <MenuItem
            ref={firstItem}
            icon={<ListIcon />}
            label="Chapters"
            detail={chapterNumber ? `${chapterNumber} / ${chapterCount}` : undefined}
            onPress={() => {
              onOpenChange(false)
              onShowChapters()
            }}
            isDisabled={!chapterCount}
          />
          <MenuItem
            icon={theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            label={theme === 'dark' ? 'Light theme' : 'Dark theme'}
            onPress={onToggleTheme}
          />
          <MenuItem
            icon={<LibraryIcon />}
            label="Your library"
            onPress={() => {
              onOpenChange(false)
              onGoHome()
            }}
          />
        </section>

        {/* The floating pill */}
        <div className="pointer-events-auto flex items-center rounded-full border border-border bg-overlay/95 p-1 text-overlay-foreground shadow-overlay backdrop-blur-xl">
          <Button
            variant="ghost"
            onPress={() => {
              onOpenChange(false)
              onShowChapters()
            }}
            isDisabled={!chapterCount}
            className="h-10 rounded-full pr-4 pl-3 text-[0.9375rem] font-normal"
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
            className="size-10 rounded-full"
          >
            {open ? <CloseIcon /> : <MenuIcon />}
          </Button>
        </div>
      </div>
    </>
  )
}

interface MenuItemProps {
  ref?: React.Ref<HTMLButtonElement>
  icon: React.ReactNode
  label: string
  detail?: string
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
      {detail && <span className="text-sm text-muted tabular-nums">{detail}</span>}
    </Button>
  )
}
