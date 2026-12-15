import { describe, expect, it, vi } from 'vitest'
import { createFontCache } from './fontCache'
import { FONT_FILES, fontFaceCss } from './fonts'

const blob = () => new Blob([new Uint8Array([1, 2, 3])])

function setup(fetchFile: (file: string) => Promise<Blob>) {
  let n = 0
  return createFontCache({
    files: ['a.woff2', 'b.woff2'],
    fetchFile,
    createUrl: () => `blob:papyrus/${++n}`,
    baseUrl: () => 'https://papyrus.example',
  })
}

describe('createFontCache', () => {
  it('uses the web address until a file is copied, then the in-memory copy', async () => {
    const cache = setup(async () => blob())
    expect(cache.urlFor('a.woff2')).toBe('https://papyrus.example/fonts/a.woff2')
    await cache.load()
    expect(cache.urlFor('a.woff2')).toMatch(/^blob:/)
    expect(cache.urlFor('b.woff2')).toMatch(/^blob:/)
    expect(cache.complete()).toBe(true)
  })

  it('never throws when offline, and copies the missing files once back online', async () => {
    let online = false
    const fetchFile = vi.fn(async (file: string) => {
      if (!online && file === 'b.woff2') throw new TypeError('Failed to fetch')
      return blob()
    })
    const cache = setup(fetchFile)
    await expect(cache.load()).resolves.toBeUndefined()
    expect(cache.urlFor('a.woff2')).toMatch(/^blob:/)
    expect(cache.urlFor('b.woff2')).toBe('https://papyrus.example/fonts/b.woff2')
    expect(cache.complete()).toBe(false)

    online = true
    await cache.load()
    expect(cache.urlFor('b.woff2')).toMatch(/^blob:/)
    // a.woff2 was already copied, so it isn't fetched again.
    expect(fetchFile.mock.calls.filter(([f]) => f === 'a.woff2')).toHaveLength(1)
  })

  it('tells listeners when new copies arrive (so the reader rebuilds its CSS)', async () => {
    const cache = setup(async () => blob())
    const listener = vi.fn()
    cache.subscribe(listener)
    const before = cache.version()
    await cache.load()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(cache.version()).toBe(before + 1)
    await cache.load() // nothing new
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('gives a new resolver only when copies change, and old resolvers keep their answers', async () => {
    let online = false
    const cache = setup(async (file) => {
      if (!online && file === 'b.woff2') throw new TypeError('Failed to fetch')
      return blob()
    })
    const first = cache.resolver()
    expect(cache.resolver()).toBe(first) // same until something changes
    await cache.load()
    const second = cache.resolver()
    expect(second).not.toBe(first)
    expect(first('a.woff2')).toBe('https://papyrus.example/fonts/a.woff2')
    expect(second('a.woff2')).toMatch(/^blob:/)
    expect(second('b.woff2')).toBe('https://papyrus.example/fonts/b.woff2')
    await cache.load() // still offline: nothing new
    expect(cache.resolver()).toBe(second)
    online = true
    await cache.load()
    expect(cache.resolver()('b.woff2')).toMatch(/^blob:/)
  })

  it('shares one copying run between callers', async () => {
    const fetchFile = vi.fn(async () => blob())
    const cache = setup(fetchFile)
    await Promise.all([cache.load(), cache.load(), cache.ready(1000)])
    expect(fetchFile).toHaveBeenCalledTimes(2)
  })

  it('ready() stops waiting after the time limit', async () => {
    vi.useFakeTimers()
    try {
      const cache = setup(() => new Promise<Blob>(() => {})) // never answers
      let done = false
      void cache.ready(500).then(() => (done = true))
      await vi.advanceTimersByTimeAsync(499)
      expect(done).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      expect(done).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('treats an empty file as a failure', async () => {
    const cache = setup(async () => new Blob([]))
    await cache.load()
    expect(cache.complete()).toBe(false)
  })
})

describe('fontFaceCss', () => {
  it('lists every shipped font file exactly once in FONT_FILES', () => {
    expect(new Set(FONT_FILES).size).toBe(FONT_FILES.length)
    expect(FONT_FILES).toContain('atkinson-hyperlegible-latin-400-normal.woff2')
    expect(FONT_FILES).toContain('literata-latin-wght-normal.woff2')
  })

  it('only names files that really exist in public/fonts (so the offline copy has them)', () => {
    // A lazy glob only lists the matching files; nothing is loaded.
    const onDisk = Object.keys(import.meta.glob('../../public/fonts/*.woff2')).map((path) => path.split('/').pop())
    expect(FONT_FILES.filter((file) => !onDisk.includes(file))).toEqual([])
  })

  it('can point every font at an in-memory copy', () => {
    const css = fontFaceCss((file) => `blob:papyrus/${file}`)
    expect(css).toContain('url("blob:papyrus/atkinson-hyperlegible-latin-400-normal.woff2")')
    expect(css).not.toContain('/fonts/')
  })
})
