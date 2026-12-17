/**
 * Small notes from the offline helper (the service worker):
 *  - "Papyrus works offline now" the first time everything is saved.
 *  - "A new version is ready" when an update has downloaded. It waits for
 *    your tap, so the page never reloads while you're reading.
 * Shown on the library screen only; in a book it waits until you go back.
 * The note springs up from the bottom and sinks away again (Motion).
 */
import { Button } from '@heroui/react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect } from 'react'
import { spring } from '../lib/motion'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { CheckIcon, CloseIcon } from './icons'

const OFFLINE_NOTE_MS = 5000
// Look for a new version once an hour while the app stays open.
const UPDATE_CHECK_MS = 60 * 60 * 1000

export function AppUpdates({ visible }: { visible: boolean }) {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return
      const check = () => {
        if (navigator.onLine) void registration.update()
      }
      setInterval(check, UPDATE_CHECK_MS)
      // Also look when you come back to the app or the connection returns,
      // so a fix reaches the installed app without waiting for the hourly look.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
      window.addEventListener('online', check)
    },
  })

  useEffect(() => {
    if (!offlineReady || !visible) return
    const timer = setTimeout(() => setOfflineReady(false), OFFLINE_NOTE_MS)
    return () => clearTimeout(timer)
  }, [offlineReady, visible, setOfflineReady])

  const show = visible && (needRefresh || offlineReady)

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-[max(env(safe-area-inset-bottom),1rem)]"
    >
      <AnimatePresence>
      {show && (
      <m.div
        key="note"
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.96, transition: { duration: 0.18 } }}
        transition={spring.snappy}
        className="pointer-events-auto flex w-full max-w-md items-center gap-3 glass-strong rounded-2xl p-3 pl-4 text-overlay-foreground"
      >
        {needRefresh ? (
          <>
            <p className="flex-1 text-sm">A new version of Papyrus is ready.</p>
            <Button size="sm" variant="ghost" onPress={() => setNeedRefresh(false)}>
              Later
            </Button>
            <Button size="sm" variant="primary" onPress={() => void updateServiceWorker(true)}>
              Update
            </Button>
          </>
        ) : (
          <>
            <CheckIcon className="shrink-0 text-gold-graphic" />
            <p className="flex-1 text-sm">Papyrus works offline now.</p>
            <Button
              size="sm"
              variant="ghost"
              isIconOnly
              aria-label="Close"
              onPress={() => setOfflineReady(false)}
            >
              <CloseIcon width={18} height={18} />
            </Button>
          </>
        )}
      </m.div>
      )}
      </AnimatePresence>
    </div>
  )
}
