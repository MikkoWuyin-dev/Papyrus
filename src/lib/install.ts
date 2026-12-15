/**
 * "Install Papyrus" support.
 *
 * Chrome on Android fires a `beforeinstallprompt` event when the app can be
 * installed. We keep that event, show our own Install button, and replay it
 * when you tap. Safari never fires it (on iPhone you use Share > Add to Home
 * Screen), so there the button simply never shows.
 */
import { useSyncExternalStore } from 'react'

/** The parts of Chrome's event we use. It isn't in TypeScript's DOM types yet. */
export interface InstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable'

export interface InstallStore {
  /** True while there's a saved prompt we can show. */
  canInstall(): boolean
  /** Shows the browser's install dialog. A prompt can only be used once. */
  install(): Promise<InstallOutcome>
  subscribe(listener: () => void): () => void
  /** Wire up the browser events. Returns a function that unwires them. */
  attach(target: Pick<Window, 'addEventListener' | 'removeEventListener'>): () => void
}

export function createInstallStore(): InstallStore {
  let saved: InstallPromptEvent | null = null
  const listeners = new Set<() => void>()
  const emit = () => listeners.forEach((l) => l())

  const onPrompt = (event: Event) => {
    // Stop Chrome's own mini bar; we show a button instead.
    event.preventDefault()
    saved = event as InstallPromptEvent
    emit()
  }
  const onInstalled = () => {
    saved = null
    emit()
  }

  return {
    canInstall: () => saved !== null,
    async install() {
      const event = saved
      if (!event) return 'unavailable'
      saved = null
      emit()
      await event.prompt()
      const { outcome } = await event.userChoice
      return outcome
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    attach(target) {
      target.addEventListener('beforeinstallprompt', onPrompt)
      target.addEventListener('appinstalled', onInstalled)
      return () => {
        target.removeEventListener('beforeinstallprompt', onPrompt)
        target.removeEventListener('appinstalled', onInstalled)
      }
    },
  }
}

/** The app's one store. Attached in main.tsx before React starts, so an early event isn't missed. */
export const installer = createInstallStore()

/** True when Papyrus can be installed right now. */
export function useCanInstall(): boolean {
  return useSyncExternalStore(installer.subscribe, installer.canInstall, () => false)
}
