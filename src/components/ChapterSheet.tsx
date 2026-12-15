/**
 * The chapter list, with a "type a number, Go" box like Novel Phoenix.
 *
 * It's a HeroUI Drawer: a sheet that slides up from the bottom. You can
 * close it by dragging the handle down, tapping outside it, the X, or the
 * Escape key on a laptop. HeroUI (via React Aria) handles all of that, plus
 * keeping keyboard focus inside the sheet while it's open.
 *
 * The sheet also shrinks to fit above the phone's on-screen keyboard (the
 * .sheet-fit class in index.css), so the number box and Go stay in view
 * while you type.
 */
import { Button, Drawer, Input, Label, TextField } from '@heroui/react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { parseChapterNumber } from '../lib/toc'
import type { ReaderChapter } from './Reader'

interface Props {
  open: boolean
  chapters: ReaderChapter[]
  currentNumber?: number
  onPick: (chapter: ReaderChapter) => void
  onClose: () => void
}

export function ChapterSheet({ open, chapters, currentNumber, onPick, onClose }: Props) {
  const [input, setInput] = useState('')
  const [invalid, setInvalid] = useState(false)
  const currentRef = useRef<HTMLButtonElement>(null)

  // Scroll the list so the chapter you're reading is in view. The list only
  // exists while the sheet is open, so wait a frame for it to appear.
  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => currentRef.current?.scrollIntoView({ block: 'center' }))
    return () => cancelAnimationFrame(frame)
  }, [open])

  function go(event: FormEvent) {
    event.preventDefault()
    const n = parseChapterNumber(input, chapters.length)
    if (n === null) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    setInput('')
    onPick(chapters[n - 1])
  }

  // The number column is as wide as the longest number ("9" or "120"), so
  // short lists don't start with an empty gap before every title.
  const numberWidth = `${String(chapters.length).length}ch`

  return (
    <Drawer.Backdrop isOpen={open} onOpenChange={(isOpen) => !isOpen && onClose()} variant="opaque">
      <Drawer.Content placement="bottom">
        <Drawer.Dialog aria-label="Contents" className="glass-strong sheet-fit mx-auto flex w-full max-w-xl flex-col">
          <Drawer.Handle />
          {/* The title and the X share one row, with room below before the number box. */}
          <Drawer.Header className="mb-4 flex-row items-center justify-between gap-3">
            <Drawer.Heading className="font-serif text-lg font-semibold">Contents</Drawer.Heading>
            <Drawer.CloseTrigger aria-label="Close contents" className="static shrink-0" />
          </Drawer.Header>

          {/* The number box stays put while the list scrolls under the hairline below it. */}
          <form onSubmit={go} className="flex items-end gap-2 px-1 pb-3">
            <TextField
              className="min-w-0 flex-1"
              value={input}
              onChange={(value) => {
                setInput(value)
                setInvalid(false)
              }}
              isInvalid={invalid}
            >
              <Label className="sr-only">Chapter number</Label>
              <Input
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder={`Go to number (1–${chapters.length})`}
                className="w-full"
              />
            </TextField>
            <Button type="submit" variant="primary">
              Go
            </Button>
          </form>
          {invalid && (
            <p role="alert" className="-mt-1 px-1 pb-2 text-sm text-danger">
              Type a number from 1 to {chapters.length}.
            </p>
          )}

          <Drawer.Body className="min-h-0 flex-1 border-t border-separator pt-2">
            {/* The side padding lines the rows up with the edges of the number box above. */}
            <ol className="px-1 pb-[max(env(safe-area-inset-bottom),0.5rem)]">
              {chapters.map((chapter) => {
                const isCurrent = chapter.number === currentNumber
                return (
                  <li key={chapter.number}>
                    <button
                      ref={isCurrent ? currentRef : undefined}
                      type="button"
                      onClick={() => onPick(chapter)}
                      aria-current={isCurrent ? 'true' : undefined}
                      className={`press flex w-full items-baseline gap-3 rounded-xl px-3 py-3 text-left text-[0.9375rem] hover:bg-default active:bg-default ${isCurrent ? 'bg-accent-soft font-semibold text-blue-ink' : 'text-foreground'}`}
                      style={{ paddingLeft: `${0.75 + chapter.depth * 1}rem` }}
                    >
                      <span
                        className={`shrink-0 text-right text-sm tabular-nums ${isCurrent ? 'text-gold-ink' : 'text-muted'}`}
                        style={{ minWidth: numberWidth }}
                      >
                        {chapter.number}
                      </span>
                      <span className="min-w-0 flex-1">{chapter.label}</span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </Drawer.Body>
        </Drawer.Dialog>
      </Drawer.Content>
    </Drawer.Backdrop>
  )
}
