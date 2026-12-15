import { describe, expect, it, vi } from 'vitest'
import { keepAppFontsOnCopies } from './appFonts'
import type { Face } from './fonts'
import { FONT_FACES } from './fonts'

const face = (family: string, file: string, style: Face['style'] = 'normal'): Face => ({
  family,
  file,
  style,
  weight: '400',
  range: 'U+0000-00FF',
})

function fakeCache() {
  const copies = new Set<string>()
  const listeners = new Set<() => void>()
  return {
    hasCopy: (file: string) => copies.has(file),
    urlFor: (file: string) => (copies.has(file) ? `blob:papyrus/${file}` : `https://papyrus.example/fonts/${file}`),
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    arrive(...files: string[]) {
      files.forEach((f) => copies.add(f))
      listeners.forEach((l) => l())
    },
  }
}

describe('keepAppFontsOnCopies', () => {
  const figtree = face('Papyrus Figtree', 'figtree.woff2')
  const playfairItalic = face('Papyrus Playfair', 'playfair-italic.woff2', 'italic')

  it('adds an in-memory face for each copied file, once, and only from blob addresses', () => {
    const cache = fakeCache()
    const addFace = vi.fn(async () => {})
    keepAppFontsOnCopies({ cache, addFace, inUse: () => false, faces: [figtree, playfairItalic] })
    expect(addFace).not.toHaveBeenCalled() // nothing copied yet: keep the web-address fonts

    cache.arrive('figtree.woff2')
    expect(addFace).toHaveBeenCalledTimes(1)
    expect(addFace).toHaveBeenCalledWith(figtree, 'blob:papyrus/figtree.woff2', false)

    cache.arrive('playfair-italic.woff2')
    expect(addFace).toHaveBeenCalledTimes(2) // figtree isn't added a second time
  })

  it('loads the faces already on screen before switching, so text does not flicker', () => {
    const cache = fakeCache()
    cache.arrive('figtree.woff2', 'playfair-italic.woff2')
    const addFace = vi.fn(async () => {})
    keepAppFontsOnCopies({
      cache,
      addFace,
      inUse: (f) => f.family === 'Papyrus Figtree',
      faces: [figtree, playfairItalic],
    })
    expect(addFace).toHaveBeenCalledWith(figtree, expect.any(String), true)
    expect(addFace).toHaveBeenCalledWith(playfairItalic, expect.any(String), false)
  })

  it('tries a face again with the next copies if adding it failed', async () => {
    const cache = fakeCache()
    cache.arrive('figtree.woff2')
    const addFace = vi.fn().mockRejectedValueOnce(new Error('bad font')).mockResolvedValue(undefined)
    keepAppFontsOnCopies({ cache, addFace, inUse: () => false, faces: [figtree] })
    await Promise.resolve()
    await Promise.resolve()
    cache.arrive('other.woff2')
    expect(addFace).toHaveBeenCalledTimes(2)
  })

  it('covers the interface and heading fonts by default', () => {
    const families = new Set(FONT_FACES.map((f) => f.family))
    expect(families).toContain('Papyrus Figtree')
    expect(families).toContain('Papyrus Playfair')
  })
})
