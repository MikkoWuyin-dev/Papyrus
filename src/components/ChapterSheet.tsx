/**
 * The chapter list, with a "type a number, Go" box like Novel Phoenix.
 * A simple full-height sheet for Version 1; Version 2 moves it into the
 * bottom drawer.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { parseChapterNumber } from '../lib/toc'
import type { ReaderChapter } from './Reader'
import { IconButton } from './IconButton'
import { CloseIcon } from './icons'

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

  // Scroll the list so the chapter you're reading is in view.
  useEffect(() => {
    if (open) currentRef.current?.scrollIntoView({ block: 'center' })
  }, [open])

  // Close with the Escape key on a laptop.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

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

  return (
    <div
      className={`fixed inset-0 z-30 transition ${open ? 'visible' : 'invisible'}`}
      aria-hidden={!open}
    >
      <div
        className={`absolute inset-0 bg-black/40 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`}
        onClick={onClose}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Chapters"
        className={`absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col rounded-t-2xl bg-white shadow-2xl transition-transform duration-300 ease-out dark:bg-neutral-900 ${open ? 'translate-y-0' : 'translate-y-full'}`}
      >
        <div className="flex items-center justify-between px-5 pt-3 pb-2">
          <h2 className="text-lg font-semibold">Chapters</h2>
          <IconButton onClick={onClose} aria-label="Close chapters">
            <CloseIcon />
          </IconButton>
        </div>

        <form onSubmit={go} className="flex gap-2 px-5 pb-3">
          <input
            inputMode="numeric"
            pattern="[0-9]*"
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              setInvalid(false)
            }}
            placeholder={`Go to chapter (1–${chapters.length})`}
            aria-label="Chapter number"
            aria-invalid={invalid}
            className={`min-w-0 flex-1 rounded-xl bg-neutral-100 px-4 py-2.5 text-base outline-none placeholder:text-neutral-400 focus:ring-2 focus:ring-accent dark:bg-neutral-800 ${invalid ? 'ring-2 ring-red-500' : ''}`}
          />
          <button type="submit" className="rounded-xl bg-accent px-5 font-semibold text-white active:opacity-80">
            Go
          </button>
        </form>

        <ol className="flex-1 overflow-y-auto overscroll-contain px-2 pb-[max(env(safe-area-inset-bottom),1rem)]">
          {chapters.map((chapter) => {
            const isCurrent = chapter.number === currentNumber
            return (
              <li key={chapter.number}>
                <button
                  ref={isCurrent ? currentRef : undefined}
                  type="button"
                  onClick={() => onPick(chapter)}
                  className={`flex w-full items-baseline gap-3 rounded-xl px-3 py-3 text-left active:bg-black/5 dark:active:bg-white/10 ${isCurrent ? 'font-semibold text-accent' : ''}`}
                  style={{ paddingLeft: `${0.75 + chapter.depth * 1}rem` }}
                >
                  <span className="w-8 shrink-0 text-right text-sm text-neutral-400 tabular-nums">{chapter.number}</span>
                  <span className="min-w-0 flex-1">{chapter.label}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
