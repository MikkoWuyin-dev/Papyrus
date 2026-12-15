/**
 * The auto scroll controls: a small floating bar just above the reader's
 * pill while auto scroll is on.
 *
 *   [ ▶/❚❚ ]  [ − ]  Speed 3  [ + ]  [ × ]
 *
 * Touching the page pauses auto scroll; the play button carries on.
 * The X turns it off and the bar goes away.
 */
import { Button } from '@heroui/react'
import type { AutoScrollState, PauseReason } from '../lib/autoScroll'
import { CloseIcon, MinusIcon, PauseIcon, PlayIcon, PlusIcon } from './icons'

interface Props {
  state: AutoScrollState
  reason?: PauseReason
  speed: number
  minSpeed: number
  maxSpeed: number
  onPlay: () => void
  onPause: () => void
  onSpeed: (speed: number) => void
  onClose: () => void
}

export function AutoScrollBar({ state, reason, speed, minSpeed, maxSpeed, onPlay, onPause, onSpeed, onClose }: Props) {
  const running = state === 'running'
  const note = state === 'paused' ? (reason === 'end' ? 'End of chapter' : 'Paused') : `Speed ${speed}`

  return (
    <div
      role="toolbar"
      aria-label="Auto scroll"
      className="pointer-events-auto mb-2 flex items-center gap-0.5 rounded-full border border-border bg-overlay/95 p-1 text-overlay-foreground shadow-overlay backdrop-blur-xl"
    >
      <Button
        variant="primary"
        isIconOnly
        aria-label={running ? 'Pause auto scroll' : 'Carry on auto scrolling'}
        onPress={running ? onPause : onPlay}
        className="size-10 rounded-full"
      >
        {running ? <PauseIcon width={18} height={18} /> : <PlayIcon width={18} height={18} />}
      </Button>
      <Button
        variant="ghost"
        isIconOnly
        aria-label="Slower"
        isDisabled={speed <= minSpeed}
        onPress={() => onSpeed(speed - 1)}
        className="size-10 rounded-full"
      >
        <MinusIcon width={20} height={20} />
      </Button>
      <span aria-live="polite" className="w-[7.5rem] text-center text-sm tabular-nums">
        {note}
      </span>
      <Button
        variant="ghost"
        isIconOnly
        aria-label="Faster"
        isDisabled={speed >= maxSpeed}
        onPress={() => onSpeed(speed + 1)}
        className="size-10 rounded-full"
      >
        <PlusIcon width={20} height={20} />
      </Button>
      <span aria-hidden className="mx-0.5 h-6 w-px bg-separator" />
      <Button variant="ghost" isIconOnly aria-label="Turn off auto scroll" onPress={onClose} className="size-10 rounded-full">
        <CloseIcon width={20} height={20} />
      </Button>
    </div>
  )
}
