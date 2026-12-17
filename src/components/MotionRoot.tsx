/**
 * Motion (motion.dev), the animation library, set up for the whole app.
 *
 * Why Motion on top of the plain CSS motion in index.css: CSS can't animate
 * something on its way out of the page, can't follow your finger, and can't
 * change its mind halfway. Motion does all three: the reader menu you can
 * drag down to close, cards that leave the library and let the others slide
 * up, and springs that pick up from wherever they are if you tap again
 * mid-animation.
 *
 * Keeping it light:
 *   - Components use `m` (from motion/react-m), a tiny shell. The real
 *     engine (lib/motionFeatures.ts) is a separate download that loads after
 *     the first screen, so Motion never slows down opening the app.
 *     `strict` throws if anyone uses the heavy `motion` component by mistake.
 *   - With "reduce motion" on in the phone's settings, Motion turns off
 *     every movement and keeps only quick fades (reducedMotion="user").
 *
 * The screen-to-screen changes (cover-to-page morph, light/dark fade,
 * list ↔ grid) stay on the browser's View Transitions in viewTransition.ts.
 */
import { LazyMotion, MotionConfig } from 'motion/react'
import type { ReactNode } from 'react'

const loadFeatures = () => import('../lib/motionFeatures').then((mod) => mod.default)

export function MotionRoot({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={loadFeatures} strict>
        {children}
      </LazyMotion>
    </MotionConfig>
  )
}

