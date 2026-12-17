import { describe, expect, it, vi } from 'vitest'
import { asyncEntryScript } from './asyncEntry'
import { whenPageReady, type StartupDocument } from './startup'

describe('asyncEntryScript', () => {
  it('marks the entry script async', () => {
    const html = '<head><script type="module" crossorigin src="/assets/index-abc.js"></script><link rel="stylesheet" href="/a.css"></head>'
    expect(asyncEntryScript(html)).toBe(
      '<head><script type="module" async crossorigin src="/assets/index-abc.js"></script><link rel="stylesheet" href="/a.css"></head>',
    )
  })

  it('leaves inline scripts and already-async scripts alone', () => {
    const html = '<script>var a = 1</script><script type="module" async src="/x.js"></script>'
    expect(asyncEntryScript(html)).toBe(html)
  })
})

type Listener = () => void

function fakeLink(loaded: boolean) {
  const listeners: Record<string, Listener[]> = {}
  return {
    sheet: loaded ? {} : null,
    addEventListener: (type: string, fn: Listener) => {
      ;(listeners[type] ??= []).push(fn)
    },
    fire: (type: string) => listeners[type]?.forEach((fn) => fn()),
  }
}

function fakeDoc(readyState: DocumentReadyState, links: ReturnType<typeof fakeLink>[]) {
  let onReady: Listener | undefined
  const doc: StartupDocument = {
    readyState,
    addEventListener: (_type, fn) => {
      onReady = fn
    },
    querySelectorAll: () => links,
  }
  return { doc, ready: () => onReady?.() }
}

describe('whenPageReady', () => {
  it('starts at once when the page is read and styled', () => {
    const start = vi.fn()
    whenPageReady(start, fakeDoc('interactive', [fakeLink(true)]).doc)
    expect(start).toHaveBeenCalledOnce()
  })

  it('waits until the page has been read', () => {
    const start = vi.fn()
    const { doc, ready } = fakeDoc('loading', [fakeLink(true)])
    whenPageReady(start, doc)
    expect(start).not.toHaveBeenCalled()
    ready()
    expect(start).toHaveBeenCalledOnce()
  })

  it('waits for every stylesheet, and a failed one still lets the app start', () => {
    const start = vi.fn()
    const a = fakeLink(false)
    const b = fakeLink(false)
    whenPageReady(start, fakeDoc('complete', [a, fakeLink(true), b]).doc)
    a.fire('load')
    expect(start).not.toHaveBeenCalled()
    b.fire('error')
    expect(start).toHaveBeenCalledOnce()
    b.fire('load')
    expect(start).toHaveBeenCalledOnce()
  })
})
