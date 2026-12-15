import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { createStore } from './storage'

let n = 0
const freshStore = () => createStore(`papyrus-test-${n++}`)
const bytes = (...values: number[]) => new Uint8Array(values).buffer

describe('storage', () => {
  it('keeps a book and its file', async () => {
    const s = freshStore()
    await s.addBook({ id: 'b1', title: 'Golden Son', author: 'Pierce Brown' }, bytes(1, 2, 3))

    expect((await s.getBook('b1'))?.title).toBe('Golden Son')
    expect(new Uint8Array((await s.getBookFile('b1'))!)).toEqual(new Uint8Array([1, 2, 3]))
  })

  it('lists the most recently opened book first', async () => {
    const s = freshStore()
    await s.addBook({ id: 'old', title: 'Old', author: '' }, bytes(1))
    await s.addBook({ id: 'new', title: 'New', author: '' }, bytes(2))
    await s.updateBook('old', { lastOpenedAt: Date.now() + 1000 })

    expect((await s.listBooks()).map((b) => b.id)).toEqual(['old', 'new'])
  })

  it('saves and restores the reading position', async () => {
    const s = freshStore()
    const position = {
      bookId: 'b1',
      cfi: 'epubcfi(/6/8!/4/2/10/1:120)',
      href: 'Text/ch3.xhtml',
      chapterLabel: 'Chapter 3',
      updatedAt: 1,
    }
    await s.savePosition(position)
    expect(await s.getPosition('b1')).toEqual(position)

    await s.savePosition({ ...position, cfi: 'epubcfi(/6/10!/4/2/1:0)', updatedAt: 2 })
    expect((await s.getPosition('b1'))?.cfi).toBe('epubcfi(/6/10!/4/2/1:0)')
  })

  it('removing a book removes its file and position too', async () => {
    const s = freshStore()
    await s.addBook({ id: 'b1', title: 'T', author: '' }, bytes(1))
    await s.savePosition({ bookId: 'b1', cfi: 'x', href: 'h', updatedAt: 1 })
    await s.removeBook('b1')

    expect(await s.getBook('b1')).toBeUndefined()
    expect(await s.getBookFile('b1')).toBeUndefined()
    expect(await s.getPosition('b1')).toBeUndefined()
  })
})
