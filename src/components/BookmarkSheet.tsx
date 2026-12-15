/**
 * Your bookmarks for this book, in a sheet that slides up from the bottom
 * (the same HeroUI Drawer as the contents list).
 *
 * Each row shows the chapter, the first words at that spot and how far
 * through the book it is. Tap a row to jump there; tap the bin to delete it.
 */
import { Button, Drawer } from '@heroui/react'
import { formatPercent } from '../lib/progress'
import type { Bookmark } from '../lib/storage'
import { BookmarkIcon, TrashIcon } from './icons'

interface Props {
  open: boolean
  bookmarks: Bookmark[]
  onPick: (bookmark: Bookmark) => void
  onDelete: (bookmark: Bookmark) => void
  onClose: () => void
}

export function BookmarkSheet({ open, bookmarks, onPick, onDelete, onClose }: Props) {
  return (
    <Drawer.Backdrop isOpen={open} onOpenChange={(isOpen) => !isOpen && onClose()} variant="opaque">
      <Drawer.Content placement="bottom">
        <Drawer.Dialog aria-label="Bookmarks" className="glass-strong mx-auto flex max-h-[85dvh] w-full max-w-xl flex-col">
          <Drawer.Handle />
          {/* The title and the X share one row, like Contents. */}
          <Drawer.Header className="mb-2 flex-row items-center justify-between gap-3">
            <Drawer.Heading className="font-serif text-lg font-semibold">Bookmarks</Drawer.Heading>
            <Drawer.CloseTrigger aria-label="Close bookmarks" className="static shrink-0" />
          </Drawer.Header>

          <Drawer.Body className="min-h-0 flex-1">
            {bookmarks.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-10 text-center text-muted">
                <BookmarkIcon width={32} height={32} className="text-gold-graphic" />
                <p className="font-serif text-base text-foreground">No bookmarks yet</p>
                <p className="max-w-xs text-sm text-balance">Open the menu and tap Bookmark this spot to save where you are.</p>
              </div>
            ) : (
              <ul className="pb-[max(env(safe-area-inset-bottom),0.5rem)]">
                {bookmarks.map((mark) => (
                  <li key={mark.id} className="flex items-start gap-1 px-1">
                    <button
                      type="button"
                      onClick={() => onPick(mark)}
                      className="press min-w-0 flex-1 rounded-xl px-3 py-3 text-left hover:bg-default active:bg-default"
                    >
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-[0.9375rem] font-semibold text-foreground">{mark.chapterLabel ?? 'Bookmark'}</span>
                        {mark.progress !== undefined && (
                          <span className="shrink-0 text-xs text-gold-ink tabular-nums">{formatPercent(mark.progress)}</span>
                        )}
                      </span>
                      {mark.excerpt && <span className="mt-0.5 line-clamp-2 block text-sm text-muted">{mark.excerpt}</span>}
                    </button>
                    <Button
                      variant="ghost"
                      isIconOnly
                      aria-label={`Delete bookmark${mark.chapterLabel ? ` in ${mark.chapterLabel}` : ''}`}
                      onPress={() => onDelete(mark)}
                      className="mt-2 rounded-full text-muted"
                    >
                      <TrashIcon width={20} height={20} />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Drawer.Body>
        </Drawer.Dialog>
      </Drawer.Content>
    </Drawer.Backdrop>
  )
}
