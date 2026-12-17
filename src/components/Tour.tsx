/**
 * The first-run tour, drawn over the real app (the words and the order are
 * in lib/tour.ts).
 *
 * How it looks: the screen dims, a soft-edged hole is cut around one
 * control (the "spotlight"), and a glass card next to it says what that
 * control does. Next moves the spotlight to the next control; it glides
 * there on the app's soft spring. Skip tour ends it at once. Either way the
 * part is marked as seen and doesn't come back, unless you press
 * "Show the tour again" in Reading settings.
 *
 * The spotlight is one box with an enormous shadow around it: the shadow is
 * the dimmed screen, the box is the hole. Moving and resizing that one box
 * is all it takes to point somewhere else.
 *
 * While the tour is up, taps on the page do nothing (the controls under the
 * dim are only being shown, not used), so a stray tap can't open a book or
 * end the tour. Only the card's buttons, Escape and the arrow keys work.
 *
 * "Reduce motion" on: nothing glides or slides, the spotlight and card jump
 * straight to their places.
 */
import { Button } from '@heroui/react'
import { AnimatePresence, useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { spring } from '../lib/motion'
import { availableSteps, padBox, placeCard, TOUR_STEPS, tourStore, type Box, type TourPart, type TourStep } from '../lib/tour'

interface Props {
  part: TourPart
  /** Told about each step as it shows, so the screen can get ready for it (open the menu). */
  onStep?: (step: TourStep) => void
  /** The tour ended, finished or skipped. */
  onClose: () => void
}

/** How far the spotlight reaches past the control. */
const SPOT_PAD = 6

export function Tour({ part, onStep, onClose }: Props) {
  // Which steps apply is decided once, when the tour starts.
  const [steps] = useState(() => availableSteps(TOUR_STEPS[part], (target) => findTarget(target) !== null))
  const [index, setIndex] = useState(0)
  const step = steps[index]
  const last = index === steps.length - 1
  const reduceMotion = useReducedMotion()

  const spot = useTargetBox(step?.target)
  const card = useRef<HTMLDivElement>(null)
  const nextButton = useRef<HTMLButtonElement>(null)
  const [cardHeight, setCardHeight] = useState(180)
  const [safe] = useState(readSafeAreas)
  const viewport = useViewport()

  // Tell the screen about each step (the reader opens its menu for one).
  // The parent passes a steady callback, so this runs once per step.
  useEffect(() => {
    if (step) onStep?.(step)
  }, [step, onStep])

  // Keyboard focus goes to Next on every step, so Enter moves on.
  useEffect(() => {
    nextButton.current?.focus({ preventScroll: true })
  }, [index])

  // Keep keyboard focus on the card. The reader's menu moves focus into
  // itself when the tour opens it; without this, Enter would press a menu
  // row under the dim instead of Next.
  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      if (card.current && !card.current.contains(event.target as Node)) nextButton.current?.focus({ preventScroll: true })
    }
    document.addEventListener('focusin', onFocusIn)
    return () => document.removeEventListener('focusin', onFocusIn)
  }, [])

  useLayoutEffect(() => {
    if (card.current) setCardHeight(card.current.offsetHeight)
  }, [index, viewport.width])

  function finish() {
    tourStore.markSeen(part)
    onClose()
  }
  const next = () => (last ? finish() : setIndex((i) => i + 1))
  const back = () => setIndex((i) => Math.max(0, i - 1))

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault()
      finish()
    } else if (event.key === 'ArrowRight') {
      next()
    } else if (event.key === 'ArrowLeft') {
      back()
    } else if (event.key === 'Tab') {
      trapFocus(event, card.current)
    }
  }

  if (!step) return null

  const hole = spot ? padBox(spot.box, SPOT_PAD, viewport.width) : null
  const { top: cardTop } = placeCard(hole, cardHeight, viewport.height, safe.top, safe.bottom)
  const move = reduceMotion ? { duration: 0 } : spring.soft
  const titleId = `tour-title-${part}`

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={`${titleId}-body`}
      onKeyDown={onKeyDown}
      className="tour fixed inset-0 z-[60]"
    >
      {/* The dim with its hole. With nothing to point at, the hole shrinks to a dot in the middle, under the card.
          (Not to zero: browsers skip drawing the shadow of a box with no size, and the dim would vanish.) */}
      <m.div
        aria-hidden
        initial={false}
        animate={
          hole
            ? { top: hole.top, left: hole.left, width: hole.width, height: hole.height, opacity: 1 }
            : { top: viewport.height / 2, left: viewport.width / 2, width: 1, height: 1, opacity: 1 }
        }
        transition={move}
        className="tour-spot absolute"
        style={{ borderRadius: spot ? spot.radius + SPOT_PAD : 0 }}
      />
      {/* The ring around the hole, in the accent colour. */}
      <m.div
        aria-hidden
        initial={false}
        animate={
          hole
            ? { top: hole.top, left: hole.left, width: hole.width, height: hole.height, opacity: 1 }
            : { opacity: 0 }
        }
        transition={move}
        className="tour-ring pointer-events-none absolute"
        style={{ borderRadius: spot ? spot.radius + SPOT_PAD : 0 }}
      />

      {/* The tip card. It glides to its new place, and its words cross-fade. */}
      <m.div
        ref={card}
        initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1, top: cardTop }}
        transition={reduceMotion ? { duration: 0 } : { ...spring.soft, opacity: { duration: 0.2 } }}
        className="glass-strong absolute inset-x-4 mx-auto max-w-sm rounded-3xl p-5 text-overlay-foreground"
        style={{ top: cardTop }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={step.id}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: reduceMotion ? 0 : 0.16 }}
          >
            <p className="text-xs font-semibold tracking-wider text-gold-ink uppercase tabular-nums">
              {index + 1} of {steps.length}
            </p>
            <h2 id={titleId} className="mt-1.5 font-serif text-xl leading-snug font-semibold">
              {step.title}
            </h2>
            <p id={`${titleId}-body`} className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted">
              {step.body}
            </p>
          </m.div>
        </AnimatePresence>

        <div className="mt-4 flex items-center gap-2">
          {/* Where you are: one dot per step, the current one stretched. */}
          <div aria-hidden className="flex gap-1.5">
            {steps.map((s, i) => (
              <span
                key={s.id}
                className={`h-1.5 rounded-full transition-all duration-300 motion-reduce:transition-none ${i === index ? 'w-4 bg-accent' : 'w-1.5 bg-foreground/25'}`}
              />
            ))}
          </div>
          <div className="ml-auto flex items-center gap-1">
            {last ? null : (
              <Button variant="ghost" size="sm" onPress={finish} className="text-muted">
                Skip tour
              </Button>
            )}
            {index > 0 && (
              <Button variant="tertiary" size="sm" onPress={back}>
                Back
              </Button>
            )}
            <Button ref={nextButton} variant="primary" size="sm" onPress={next}>
              {last ? 'Done' : 'Next'}
            </Button>
          </div>
        </div>
      </m.div>
    </div>,
    document.body,
  )
}

/** The control a step points at, if it's on screen. */
function findTarget(target: string): HTMLElement | null {
  const el = document.querySelector<HTMLElement>(`[data-tour="${target}"]`)
  if (!el) return null
  const box = el.getBoundingClientRect()
  return box.width > 0 && box.height > 0 ? el : null
}

/**
 * Where the step's control is on screen, kept up to date every frame while
 * the step shows: the reader's menu springs open under the spotlight, and
 * the page may scroll or turn sideways.
 */
function useTargetBox(target: string | undefined): { box: Box; radius: number } | null {
  const [spot, setSpot] = useState<{ box: Box; radius: number } | null>(null)

  useEffect(() => {
    if (!target) return
    findTarget(target)?.scrollIntoView({ block: 'nearest' })
    let frame = 0
    let lastKey = ''
    const measure = () => {
      const el = findTarget(target)
      if (el) {
        const r = el.getBoundingClientRect()
        const radius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, r.height / 2)
        const key = `${Math.round(r.top)},${Math.round(r.left)},${Math.round(r.width)},${Math.round(r.height)},${radius}`
        if (key !== lastKey) {
          lastKey = key
          setSpot({ box: { top: r.top, left: r.left, width: r.width, height: r.height }, radius })
        }
      } else if (lastKey !== 'none') {
        lastKey = 'none'
        setSpot(null)
      }
      frame = requestAnimationFrame(measure)
    }
    measure()
    return () => cancelAnimationFrame(frame)
  }, [target])

  // A step with no target has no spotlight, whatever the last step measured.
  return target ? spot : null
}

function useViewport() {
  const read = () => ({ width: window.innerWidth, height: window.innerHeight })
  const [size, setSize] = useState(read)
  useEffect(() => {
    const onResize = () => setSize(read())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return size
}

/** The phone's notch and home bar, in pixels, so the card stays clear of them. */
function readSafeAreas(): { top: number; bottom: number } {
  const probe = document.createElement('div')
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)'
  document.body.appendChild(probe)
  const style = getComputedStyle(probe)
  const areas = { top: parseFloat(style.paddingTop) || 0, bottom: parseFloat(style.paddingBottom) || 0 }
  probe.remove()
  return areas
}

/** Tab and Shift+Tab go round the card's buttons instead of into the dimmed page. */
function trapFocus(event: KeyboardEvent, box: HTMLElement | null) {
  const items = [...(box?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? [])]
  if (items.length === 0) return
  const first = items[0]
  const lastItem = items[items.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    lastItem.focus()
  } else if (!event.shiftKey && document.activeElement === lastItem) {
    event.preventDefault()
    first.focus()
  }
}
