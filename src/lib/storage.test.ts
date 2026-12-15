import 'fake-indexeddb/auto'
import { openDB } from 'idb'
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

  it('keeps a cover picture', async () => {
    const s = freshStore()
    await s.addBook({ id: 'b1', title: 'T', author: '' }, bytes(1))
    await s.saveCover('b1', new Blob(['png-bytes'], { type: 'image/png' }))

    const cover = await s.getCover('b1')
    expect(cover?.type).toBe('image/png')
    expect(await cover?.text()).toBe('png-bytes')
  })

  it('keeps the measured page map and the progress', async () => {
    const s = freshStore()
    await s.saveLocations({ bookId: 'b1', data: '["epubcfi(/6/2!/4/1:0)"]', chars: 1600 })
    await s.savePosition({ bookId: 'b1', cfi: 'x', href: 'h', updatedAt: 1, progress: 0.42 })

    expect((await s.getLocations('b1'))?.chars).toBe(1600)
    expect((await s.getPosition('b1'))?.progress).toBe(0.42)
  })

  it('removing a book removes its cover and page map too', async () => {
    const s = freshStore()
    await s.addBook({ id: 'b1', title: 'T', author: '' }, bytes(1))
    await s.saveCover('b1', new Blob(['c']))
    await s.saveLocations({ bookId: 'b1', data: '[]', chars: 1600 })
    await s.removeBook('b1')

    expect(await s.getCover('b1')).toBeUndefined()
    expect(await s.getLocations('b1')).toBeUndefined()
  })

  it('keeps books saved by Version 1 when upgrading', async () => {
    const name = `papyrus-upgrade-${n++}`
    // Build the database exactly as Version 1 left it.
    const v1 = await openDB(name, 1, {
      upgrade(database) {
        database.createObjectStore('books', { keyPath: 'id' })
        database.createObjectStore('files', { keyPath: 'id' })
        database.createObjectStore('positions', { keyPath: 'bookId' })
      },
    })
    await v1.put('books', { id: 'old', title: 'Red Rising', author: 'Pierce Brown', addedAt: 1, lastOpenedAt: 1 })
    await v1.put('files', { id: 'old', data: bytes(9) })
    await v1.put('positions', { bookId: 'old', cfi: 'c', href: 'h', updatedAt: 1 })
    v1.close()

    const s = createStore(name)
    expect((await s.getBook('old'))?.title).toBe('Red Rising')
    expect((await s.getPosition('old'))?.cfi).toBe('c')
    expect(await s.getCover('old')).toBeUndefined()
    await s.saveCover('old', new Blob(['c']))
    expect(await s.getCover('old')).toBeDefined()
  })
  const mark = (id: string, bookId: string, createdAt: number) => ({
    id,
    bookId,
    cfi: `epubcfi(/6/${createdAt * 2}!/4/2/1:0)`,
    chapterLabel: 'Chapter 1',
    excerpt: 'Break the chains.',
    createdAt,
  })

  it("keeps each book's bookmarks apart, oldest first", async () => {
    const s = freshStore()
    await s.addBookmark(mark('m2', 'b1', 2))
    await s.addBookmark(mark('m1', 'b1', 1))
    await s.addBookmark(mark('x', 'other', 3))

    expect((await s.listBookmarks('b1')).map((m) => m.id)).toEqual(['m1', 'm2'])
    expect((await s.listBookmarks('other')).map((m) => m.id)).toEqual(['x'])
    expect(await s.listBookmarks('none')).toEqual([])
  })

  it('removes one bookmark', async () => {
    const s = freshStore()
    await s.addBookmark(mark('m1', 'b1', 1))
    await s.addBookmark(mark('m2', 'b1', 2))
    await s.removeBookmark('m1')
    expect((await s.listBookmarks('b1')).map((m) => m.id)).toEqual(['m2'])
  })

  it("removing a book removes its bookmarks, and only its bookmarks", async () => {
    const s = freshStore()
    await s.addBook({ id: 'b1', title: 'T', author: '' }, bytes(1))
    await s.addBookmark(mark('m1', 'b1', 1))
    await s.addBookmark(mark('m2', 'b1', 2))
    await s.addBookmark(mark('keep', 'b2', 3))
    await s.removeBook('b1')

    expect(await s.listBookmarks('b1')).toEqual([])
    expect((await s.listBookmarks('b2')).map((m) => m.id)).toEqual(['keep'])
  })

  it('adds the bookmarks drawer when upgrading from Version 2, keeping everything else', async () => {
    const name = `papyrus-upgrade-v2-${n++}`
    const v2 = await openDB(name, 2, {
      upgrade(database) {
        for (const store of ['books', 'files', 'covers']) database.createObjectStore(store, { keyPath: 'id' })
        for (const store of ['positions', 'locations']) database.createObjectStore(store, { keyPath: 'bookId' })
      },
    })
    await v2.put('books', { id: 'b', title: 'Golden Son', author: 'Pierce Brown', addedAt: 1, lastOpenedAt: 1 })
    await v2.put('locations', { bookId: 'b', data: '[]', chars: 1600 })
    v2.close()

    const s = createStore(name)
    expect((await s.getBook('b'))?.title).toBe('Golden Son')
    expect((await s.getLocations('b'))?.chars).toBe(1600)
    await s.addBookmark(mark('m', 'b', 1))
    expect(await s.listBookmarks('b')).toHaveLength(1)
  })
})
