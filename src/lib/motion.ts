/**
 * Shared settings for Motion animations. Motion itself is set up in
 * components/MotionRoot.tsx.
 */
import type { Transition } from 'motion/react'

/**
 * The app's springs. Real spring physics: they keep their speed if you
 * interrupt them, and settle with a small overshoot.
 *   snappy: small things (an icon, a note, a toast).
 *   soft:   big things (the menu panel, cards sliding into a gap).
 * The numbers match the feel of --spring and --spring-soft in index.css.
 */
export const spring = {
  snappy: { type: 'spring', stiffness: 520, damping: 30, mass: 0.8 },
  soft: { type: 'spring', stiffness: 380, damping: 34, mass: 1 },
} satisfies Record<string, Transition>

/** True when the phone asks for less motion. */
export function prefersReducedMotion(win: Window = window): boolean {
  return win.matchMedia('(prefers-reduced-motion: reduce)').matches
}
