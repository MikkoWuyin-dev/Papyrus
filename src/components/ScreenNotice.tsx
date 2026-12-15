/**
 * A whole-screen note for the times a book can't be shown: it's gone from
 * this device, or Papyrus couldn't open it. The logo, one line saying what
 * happened, and the way back to the library, in one centred column.
 */
import { Button } from '@heroui/react'
import { goHome } from '../route'
import { Logo } from './Logo'

export function ScreenNotice({ message }: { message: string }) {
  return (
    <div role="alert" className="flex max-w-xs flex-col items-center gap-5 text-center">
      <Logo width={56} height={56} title="" aria-hidden />
      <p className="font-serif text-lg leading-snug font-semibold text-balance">{message}</p>
      <Button variant="primary" onPress={goHome} className="h-11 rounded-full px-5">
        Back to your library
      </Button>
    </div>
  )
}
