/**
 * Where Papyrus keeps things on your device, using IndexedDB
 * (the browser's built-in database) through the small `idb` helper.
 *
 * Analogy: a filing cabinet with six drawers.
 * - `books`: a card per book (title, author, when you last opened it).
 * - `files`: the EPUB files themselves. Kept apart from the cards so the
 *   home screen can list your books without loading megabytes of data.
 * - `positions`: a bookmark per book, the spot where you stopped (and how
 *   far through the book that is).
 * - `covers`: each book's cover picture, cut out of the EPUB once.
 * - `locations`: the engine's "measuring tape" for a book (see
 *   Reader.tsx). Measuring a big book takes a few seconds, so we keep the
 *   result and only measure once.
 * - `bookmarks`: spots you saved on purpose, any number per book.
 *
 * Nothing here leaves your device.
 */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'

export interface BookRecord {
  id: string
  title: string
  author: string
  addedAt: number
  lastOpenedAt: number
  /**
   * True once we've looked for a cover picture in the file (found or not).
   * Books added by Version 1 don't have it, so the library looks for their
   * covers once, the first time it shows them.
   */
  coverChecked?: boolean
}

export interface ReadingPosition {
  bookId: string
  /** The engine's "GPS pin" for the exact spot (an EPUB CFI). */
  cfi: string
  /** File inside the book that was on screen. */
  href: string
  chapterLabel?: string
  /** How far through the whole book, from 0 to 1. Missing until the book has been measured. */
  progress?: number
  updatedAt: number
}

export interface SavedLocations {
  bookId: string
  /** The engine's list of measured spots, as JSON text (from `book.locations.save()`). */
  data: string
  /** How many characters apart the spots are. If we change it, old measurements are redone. */
  chars: number
}

export interface Bookmark {
  /** Random ID, so one book can have many. */
  id: string
  bookId: string
  /** The exact spot, as an EPUB CFI (the engine's "GPS pin"). */
  cfi: string
  chapterLabel?: string
  /** The first few words at that spot, so you can tell bookmarks apart. */
  excerpt: string
  /** How far through the book, 0 to 1, when we know it. */
  progress?: number
  createdAt: number
}

interface PapyrusDB extends DBSchema {
  books: { key: string; value: BookRecord }
  files: { key: string; value: { id: string; data: ArrayBuffer } }
  positions: { key: string; value: ReadingPosition }
  covers: { key: string; value: { id: string; image: Blob } }
  locations: { key: string; value: SavedLocations }
  bookmarks: { key: string; value: Bookmark; indexes: { byBook: string } }
}

export type Store = ReturnType<typeof createStore>

export function createStore(dbName = 'papyrus') {
  let dbPromise: Promise<IDBPDatabase<PapyrusDB>> | null = null
  const db = () =>
    (dbPromise ??= openDB<PapyrusDB>(dbName, 3, {
      // Runs when the database is new or older than this code. `oldVersion`
      // says what's already there, so books saved by Version 1 are kept and
      // only the new drawers are added.
      upgrade(database, oldVersion) {
        if (oldVersion < 1) {
          database.createObjectStore('books', { keyPath: 'id' })
          database.createObjectStore('files', { keyPath: 'id' })
          database.createObjectStore('positions', { keyPath: 'bookId' })
        }
        if (oldVersion < 2) {
          database.createObjectStore('covers', { keyPath: 'id' })
          database.createObjectStore('locations', { keyPath: 'bookId' })
        }
        if (oldVersion < 3) {
          const bookmarks = database.createObjectStore('bookmarks', { keyPath: 'id' })
          bookmarks.createIndex('byBook', 'bookId')
        }
      },
    }))

  return {
    /** Save a book and its file. Re-adding the same file keeps its added date. */
    async addBook(meta: Omit<BookRecord, 'addedAt' | 'lastOpenedAt'>, data: ArrayBuffer) {
      const d = await db()
      const tx = d.transaction(['books', 'files'], 'readwrite')
      const existing = await tx.objectStore('books').get(meta.id)
      const now = Date.now()
      const record: BookRecord = {
        ...meta,
        addedAt: existing?.addedAt ?? now,
        lastOpenedAt: now,
      }
      await Promise.all([
        tx.objectStore('books').put(record),
        tx.objectStore('files').put({ id: meta.id, data }),
        tx.done,
      ])
      return record
    },

    /** All books, most recently opened first. */
    async listBooks(): Promise<BookRecord[]> {
      const all = await (await db()).getAll('books')
      return all.sort((a, b) => b.lastOpenedAt - a.lastOpenedAt)
    },

    async getBook(id: string) {
      return (await db()).get('books', id)
    },

    async getBookFile(id: string): Promise<ArrayBuffer | undefined> {
      return (await (await db()).get('files', id))?.data
    },

    async updateBook(id: string, changes: Partial<Omit<BookRecord, 'id'>>) {
      const d = await db()
      const current = await d.get('books', id)
      if (current) await d.put('books', { ...current, ...changes })
    },

    /** Delete a book and everything saved about it. */
    async removeBook(id: string) {
      const d = await db()
      const stores = ['books', 'files', 'positions', 'covers', 'locations', 'bookmarks'] as const
      const tx = d.transaction(stores, 'readwrite')
      const marks = tx.objectStore('bookmarks')
      const markIds = await marks.index('byBook').getAllKeys(id)
      await Promise.all([
        ...stores.filter((name) => name !== 'bookmarks').map((name) => tx.objectStore(name).delete(id)),
        ...markIds.map((key) => marks.delete(key)),
        tx.done,
      ])
    },

    async addBookmark(bookmark: Bookmark) {
      await (await db()).put('bookmarks', bookmark)
    },

    /** A book's bookmarks, oldest first. (The reader re-sorts them into book order.) */
    async listBookmarks(bookId: string): Promise<Bookmark[]> {
      const all = await (await db()).getAllFromIndex('bookmarks', 'byBook', bookId)
      return all.sort((a, b) => a.createdAt - b.createdAt)
    },

    async removeBookmark(id: string) {
      await (await db()).delete('bookmarks', id)
    },

    async saveCover(id: string, image: Blob) {
      await (await db()).put('covers', { id, image })
    },

    async getCover(id: string): Promise<Blob | undefined> {
      return (await (await db()).get('covers', id))?.image
    },

    async saveLocations(locations: SavedLocations) {
      await (await db()).put('locations', locations)
    },

    async getLocations(bookId: string) {
      return (await db()).get('locations', bookId)
    },

    async savePosition(position: ReadingPosition) {
      await (await db()).put('positions', position)
    },

    async getPosition(bookId: string) {
      return (await db()).get('positions', bookId)
    },
  }
}

/** The store the app uses. Tests make their own with a different name. */
export const store = createStore()

/**
 * Ask the browser not to clear our data when space runs low.
 * Safari in particular may clear site data you haven't visited for a while;
 * this request makes that less likely (it may still say no).
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}
