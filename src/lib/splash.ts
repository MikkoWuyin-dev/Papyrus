/**
 * The loading screen: the ibis flies in and lands on its standard.
 *
 * It's drawn by index.html itself, so it shows while the app's code is still
 * downloading and starting. The screens call hideSplash() as soon as they
 * have something real to show: Home once your library is read, the Reader
 * once the book is open (or has failed to open). What happens then depends
 * on the kind of open (index.html sets it):
 *
 * - "full", the first open of a visit: the bird finishes its flight at its
 *   own pace (about 1.2 seconds from the start), then the screen fades.
 * - "quick", every other open: if the bird is still in the air, the rest of
 *   its flight is sped up so it lands in LAND_MS, then the screen fades. If
 *   the logo hasn't appeared yet (the first quarter second), it just fades.
 *
 * With "reduce motion" on there is no animation, so it fades at once.
 */

/** How long the fade-out takes. Matches the transition in index.html. */
const FADE_MS = 180
/** A sped-up landing takes this long. */
export const LAND_MS = 200
/** The longest a full flight may hold the app, whatever the animations say. */
const MAX_HOLD_MS = 1600
/** If a screen never says it's ready (a bug or a crash), get out of the way anyway. */
const FAILSAFE_MS = 15_000

let hidden = false

/** The bits of a running animation this file needs (a subset of the browser's Animation). */
export interface RunningAnimation {
  currentTime: CSSNumberish | null
  playbackRate: number
  updatePlaybackRate?: (rate: number) => void
  effect: { getComputedTiming(): ComputedEffectTiming } | null
}

/** Milliseconds until a one-off animation ends at normal speed. Looping ones count as 0. */
export function remainingMs(animation: RunningAnimation): number {
  const timing = animation.effect?.getComputedTiming()
  const end = Number(timing?.endTime ?? 0)
  if (!Number.isFinite(end)) return 0
  const now = Number(animation.currentTime ?? 0)
  return Math.max(0, end - now)
}

/**
 * Decides how to leave: how long to wait before fading, and how much to
 * speed up what's left of the flight (1 means normal speed).
 */
export function planExit(
  mode: string | undefined,
  logoVisible: boolean,
  animations: RunningAnimation[],
): { waitMs: number; speed: number } {
  if (!logoVisible) return { waitMs: 0, speed: 1 }
  const left = Math.max(0, ...animations.map(remainingMs))
  if (left === 0) return { waitMs: 0, speed: 1 }
  if (mode === 'full') return { waitMs: Math.min(left, MAX_HOLD_MS), speed: 1 }
  if (left <= LAND_MS) return { waitMs: left, speed: 1 }
  return { waitMs: LAND_MS, speed: left / LAND_MS }
}

type AnimatableElement = Element & {
  getAnimations?: (options?: { subtree?: boolean }) => RunningAnimation[]
}

/** Lands the bird (see above), then fades the loading screen out and removes it. Safe to call any number of times. */
export function hideSplash(doc: Document = document) {
  if (hidden) return
  hidden = true
  const splash = doc.getElementById('splash') as AnimatableElement | null
  if (!splash) return

  let waitMs = 0
  try {
    const logo = splash.querySelector?.('.pl') as AnimatableElement | null
    const reveal = logo?.getAnimations?.() ?? []
    // The logo is visible once its quarter-second "show" step has run.
    const logoVisible = reveal.length > 0 && reveal.every((a) => remainingMs(a) === 0)
    const flight = (splash.getAnimations?.({ subtree: true }) ?? []).filter((a) => remainingMs(a) > 0)
    const plan = planExit(doc.documentElement?.dataset.splash, logoVisible, flight)
    waitMs = plan.waitMs
    if (plan.speed > 1) {
      for (const a of flight) {
        if (a.updatePlaybackRate) a.updatePlaybackRate(plan.speed)
        else a.playbackRate = plan.speed
      }
    }
  } catch {
    waitMs = 0 // an old browser without these features: just fade
  }

  setTimeout(() => {
    splash.classList.add('pl-out')
    // Remove it after the fade. A timer rather than transitionend, because a
    // phone in power-saving mode may skip the transition and never fire it.
    setTimeout(() => splash.remove(), FADE_MS + 50)
  }, waitMs)
}

/** Makes sure a stuck loading screen can never hide the app (or an error) for long. */
export function armSplashFailsafe(win: Window = window) {
  const bail = () => hideSplash(win.document)
  setTimeout(bail, FAILSAFE_MS)
  win.addEventListener('error', bail, { once: true })
  win.addEventListener('unhandledrejection', bail, { once: true })
}

/** For tests only. */
export function resetSplashForTests() {
  hidden = false
}
