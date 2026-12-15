import { describe, expect, it } from 'vitest'
import { excerptAt, inBookOrder, newBookmarkId, shorten } from './bookmarks'

const text = (content: string, offset: number, parent?: string) => ({
  startContainer: { nodeType: 3, textContent: content, parentElement: parent === undefined ? null : { textContent: parent } },
  startOffset: offset,
})

describe('shorten', () => {
  it('leaves short text alone and tidies spaces', () => {
    expect(shorten('  Break   the\nchains. ')).toBe('Break the chains.')
  })

  it('cuts long text at a word and adds an ellipsis', () => {
    const long = 'I live for the dream that my children will be born free. That they will be what they like.'
    const out = shorten(long, 40)
    expect(out.endsWith('…')).toBe(true)
    expect(out.length).toBeLessThanOrEqual(41)
    expect(out).toBe('I live for the dream that my children…')
  })
})

describe('excerptAt', () => {
  const paragraph = 'Darrow looked up at the stars and thought of Eo, of the song she sang in the mines.'

  it('starts at the beginning of the word the spot falls in', () => {
    const offset = paragraph.indexOf('stars') + 2 // in the middle of "stars"
    expect(excerptAt(text(paragraph, offset))).toBe('stars and thought of Eo, of the song she sang in the mines.')
  })

  it('shows the whole paragraph when the spot is near its end', () => {
    const offset = paragraph.indexOf('mines')
    expect(excerptAt(text('the mines.', 4, paragraph))).toBe(paragraph)
    expect(offset).toBeGreaterThan(0)
  })

  it('reads elements and empty spots without crashing', () => {
    expect(excerptAt({ startContainer: { nodeType: 1, textContent: ' Chapter  One ' }, startOffset: 0 })).toBe('Chapter One')
    expect(excerptAt(undefined)).toBe('')
    expect(excerptAt(text('', 0))).toBe('')
  })
})

describe('inBookOrder', () => {
  // Pretend CFIs: the number is the place in the book.
  const compare = (a: string, b: string) => Number(a) - Number(b)

  it('lists bookmarks in reading order, not the order you made them', () => {
    const marks = [
      { cfi: '30', createdAt: 1 },
      { cfi: '10', createdAt: 2 },
      { cfi: '20', createdAt: 3 },
    ]
    expect(inBookOrder(marks, compare).map((m) => m.cfi)).toEqual(['10', '20', '30'])
  })

  it('falls back to creation time if the engine cannot read a pin', () => {
    const broken = () => {
      throw new Error('bad cfi')
    }
    const marks = [
      { cfi: 'b', createdAt: 2 },
      { cfi: 'a', createdAt: 1 },
    ]
    expect(inBookOrder(marks, broken).map((m) => m.cfi)).toEqual(['a', 'b'])
  })
})

describe('newBookmarkId', () => {
  it('makes a different ID each time', () => {
    expect(newBookmarkId()).not.toBe(newBookmarkId())
  })
})
