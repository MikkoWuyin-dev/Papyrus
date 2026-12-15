import { describe, expect, it } from 'vitest'
import {
  chapterForSpineIndex,
  flattenToc,
  matchSpineHref,
  parseChapterNumber,
  stripFragment,
} from './toc'

const tree = [
  { href: 'cover.xhtml', label: 'Cover' },
  {
    href: 'part1.xhtml',
    label: 'Part One',
    subitems: [
      { href: 'ch1.xhtml', label: 'Chapter 1' },
      { href: 'ch1.xhtml#scene2', label: 'Scene 2' },
      { href: 'ch2.xhtml', label: ' ' },
    ],
  },
]

describe('flattenToc', () => {
  it('numbers entries in reading order and keeps their depth', () => {
    const flat = flattenToc(tree)
    expect(flat.map((c) => [c.number, c.label, c.depth])).toEqual([
      [1, 'Cover', 0],
      [2, 'Part One', 0],
      [3, 'Chapter 1', 1],
      [4, 'Scene 2', 1],
      [5, 'Chapter 5', 1], // blank labels get a fallback
    ])
  })
})

describe('stripFragment', () => {
  it('removes the #part of a link', () => {
    expect(stripFragment('a/b.xhtml#x')).toBe('a/b.xhtml')
    expect(stripFragment('a/b.xhtml')).toBe('a/b.xhtml')
  })
})

describe('matchSpineHref', () => {
  const spine = ['Text/cover.xhtml', 'Text/chapter%201.xhtml', 'Text/ch2.xhtml']

  it('matches exact links, ignoring the #part', () => {
    expect(matchSpineHref('Text/ch2.xhtml#top', spine)).toBe('Text/ch2.xhtml')
  })
  it('matches links that use a different folder prefix', () => {
    expect(matchSpineHref('../Text/ch2.xhtml', spine)).toBe('Text/ch2.xhtml')
    expect(matchSpineHref('ch2.xhtml', spine)).toBe('Text/ch2.xhtml')
  })
  it('handles encoded spaces', () => {
    expect(matchSpineHref('Text/chapter 1.xhtml', spine)).toBe('Text/chapter%201.xhtml')
  })
  it('returns undefined when nothing matches', () => {
    expect(matchSpineHref('missing.xhtml', spine)).toBeUndefined()
  })
})

describe('chapterForSpineIndex', () => {
  const flat = flattenToc(tree)
  const spineIndex: Record<string, number> = {
    'cover.xhtml': 0,
    'part1.xhtml': 1,
    'ch1.xhtml': 2,
    'ch2.xhtml': 4,
  }
  const lookup = (c: { href: string }) => spineIndex[stripFragment(c.href)]

  it('picks the chapter that starts in the current file', () => {
    expect(chapterForSpineIndex(flat, lookup, 2)?.label).toBe('Chapter 1')
  })
  it('falls back to the previous chapter for files not in the TOC', () => {
    expect(chapterForSpineIndex(flat, lookup, 3)?.label).toBe('Chapter 1')
  })
  it('returns undefined before the first chapter', () => {
    expect(chapterForSpineIndex(flat.slice(2), lookup, 0)).toBeUndefined()
  })
})

describe('parseChapterNumber', () => {
  it('accepts whole numbers in range', () => {
    expect(parseChapterNumber(' 20 ', 40)).toBe(20)
  })
  it('rejects anything else', () => {
    expect(parseChapterNumber('0', 40)).toBeNull()
    expect(parseChapterNumber('41', 40)).toBeNull()
    expect(parseChapterNumber('2.5', 40)).toBeNull()
    expect(parseChapterNumber('abc', 40)).toBeNull()
    expect(parseChapterNumber('', 40)).toBeNull()
  })
})
