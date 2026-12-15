/**
 * Small helpers around the book engine (epub.ts).
 *
 * An EPUB is a zip file full of little web pages (one per chapter) plus a
 * table of contents. The engine unzips it and shows one chapter at a time
 * inside an iframe, a tiny browser window inside our page.
 */
import ePub from '@likecoin/epub-ts'

export interface BookInfo {
  title: string
  author: string
  /** True when the file is locked with DRM, so the text can't be read. */
  drmLocked: boolean
  /** The cover picture, if the book has one. */
  cover?: Blob
}

// Font "obfuscation" also lives in encryption.xml, but it only scrambles
// embedded fonts and is normal in DRM-free books. Anything else means DRM.
const FONT_OBFUSCATION = ['http://www.idpf.org/2008/embedding', 'http://ns.adobe.com/pdf/enc#RC']

/** Read a book's title, author and cover without showing it. */
export async function readBookInfo(data: ArrayBuffer, fallbackTitle: string): Promise<BookInfo> {
  // Give the engine its own copy so this throwaway book can't affect `data`.
  const book = ePub(data.slice(0))
  try {
    const metadata = await book.loaded.metadata
    return {
      title: metadata.title?.trim() || fallbackTitle,
      author: metadata.creator?.trim() || '',
      drmLocked: await hasDrm(book),
      cover: await coverOf(book),
    }
  } finally {
    book.destroy()
  }
}

/** Just the cover picture (used for books added before covers existed). */
export async function readCover(data: ArrayBuffer): Promise<Blob | undefined> {
  const book = ePub(data.slice(0))
  try {
    return await coverOf(book)
  } finally {
    book.destroy()
  }
}

/**
 * The book's package file names its cover image; the engine finds that
 * entry for us (`book.cover` is its path inside the zip). We copy the
 * picture out as a Blob (a chunk of file data the browser can show).
 * Any problem just means "no cover": the library draws a stand-in.
 */
async function coverOf(book: ReturnType<typeof ePub>): Promise<Blob | undefined> {
  try {
    await book.loaded.cover
    if (!book.cover || !book.archive) return undefined
    const blob = await book.archive.getBlob(book.cover)
    return blob && blob.size > 0 ? blob : undefined
  } catch {
    return undefined
  }
}

async function hasDrm(book: ReturnType<typeof ePub>): Promise<boolean> {
  const file = book.archive?.zip?.file('META-INF/encryption.xml')
  if (!file) return false
  const xml = await file.async('string')
  const algorithms = [...xml.matchAll(/Algorithm\s*=\s*"([^"]+)"/g)].map((m) => m[1])
  return algorithms.some((a) => !FONT_OBFUSCATION.includes(a))
}
