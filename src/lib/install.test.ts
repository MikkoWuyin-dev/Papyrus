import { describe, expect, it, vi } from 'vitest'
import { createInstallStore, type InstallPromptEvent } from './install'

function fakeWindow() {
  const target = new EventTarget()
  return {
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    dispatchEvent: target.dispatchEvent.bind(target),
  }
}

function promptEvent(outcome: 'accepted' | 'dismissed') {
  const event = new Event('beforeinstallprompt', { cancelable: true }) as InstallPromptEvent
  event.prompt = vi.fn(async () => {})
  event.userChoice = Promise.resolve({ outcome })
  return event
}

describe('install store', () => {
  it('has nothing to offer until the browser says the app can be installed', async () => {
    const store = createInstallStore()
    expect(store.canInstall()).toBe(false)
    expect(await store.install()).toBe('unavailable')
  })

  it('keeps the browser event, stops the default bar and tells listeners', () => {
    const store = createInstallStore()
    const win = fakeWindow()
    store.attach(win)
    const listener = vi.fn()
    store.subscribe(listener)

    const event = promptEvent('accepted')
    win.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
    expect(store.canInstall()).toBe(true)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('shows the dialog once and reports what you chose', async () => {
    const store = createInstallStore()
    const win = fakeWindow()
    store.attach(win)
    const event = promptEvent('dismissed')
    win.dispatchEvent(event)

    expect(await store.install()).toBe('dismissed')
    expect(event.prompt).toHaveBeenCalledTimes(1)
    // A prompt can only be used once, so the button goes away.
    expect(store.canInstall()).toBe(false)
    expect(await store.install()).toBe('unavailable')
  })

  it('hides the button once the app is installed', () => {
    const store = createInstallStore()
    const win = fakeWindow()
    store.attach(win)
    win.dispatchEvent(promptEvent('accepted'))
    win.dispatchEvent(new Event('appinstalled'))
    expect(store.canInstall()).toBe(false)
  })

  it('stops listening when detached', () => {
    const store = createInstallStore()
    const win = fakeWindow()
    const detach = store.attach(win)
    detach()
    win.dispatchEvent(promptEvent('accepted'))
    expect(store.canInstall()).toBe(false)
  })
})
