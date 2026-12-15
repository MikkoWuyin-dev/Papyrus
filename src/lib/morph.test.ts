import { describe, expect, it } from 'vitest'
import { movingBookId } from '../route'
import { coverMorphClass, morphBookId, prepareMorph } from './morph'

function fakeDoc(ids: string[]) {
  const els = ids.map((id) => {
    const classes = new Set<string>()
    return {
      dataset: { coverId: id },
      classes,
      classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) },
    }
  })
  const doc = {
    querySelectorAll: (sel: string) =>
      sel === '[data-cover-id]' ? els : els.filter((e) => e.classes.has(sel.slice(1))),
  } as unknown as Document
  return { doc, els }
}

describe('prepareMorph', () => {
  it('marks only the cover of the book being opened', () => {
    const { doc, els } = fakeDoc(['a', 'b'])
    prepareMorph('b', doc)
    expect(els[0].classes.size).toBe(0)
    expect(els[1].classes.has('book-cover-morph')).toBe(true)
    expect(morphBookId()).toBe('b')
  })

  it('moves the mark when another book is opened', () => {
    const { doc, els } = fakeDoc(['a', 'b'])
    prepareMorph('a', doc)
    prepareMorph('b', doc)
    expect(els[0].classes.size).toBe(0)
    expect(els[1].classes.has('book-cover-morph')).toBe(true)
  })

  it('tells the library which cover to mark when it draws', () => {
    prepareMorph('a', fakeDoc([]).doc)
    expect(coverMorphClass('a')).toBe('book-cover-morph')
    expect(coverMorphClass('b')).toBe('')
    prepareMorph(null, fakeDoc([]).doc)
    expect(coverMorphClass('a')).toBe('')
  })
})

describe('movingBookId', () => {
  it('is the book being opened', () => {
    expect(movingBookId('https://x.app/#/', '#/read/abc')).toBe('abc')
  })
  it('is the book being closed', () => {
    expect(movingBookId('https://x.app/#/read/abc', '#/')).toBe('abc')
  })
  it('is nothing when no book is involved', () => {
    expect(movingBookId('https://x.app/', '#/')).toBeNull()
  })
})
