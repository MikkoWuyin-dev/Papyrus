/**
 * In-memory copies of the reading fonts, so a chapter never needs the
 * network to get its font.
 *
 * Why this exists: each chapter is its own little web page inside an
 * iframe, and every time the engine builds that page it asks for the font
 * files again. If the connection drops at that moment, the request fails
 * and the browser quietly falls back to a plain font for that chapter (it
 * doesn't try again when the connection comes back). The offline helper
 * (service worker) keeps copies of the files, but we can't count on it
 * answering requests made from inside the book's iframe.
 *
 * So the app fetches each font file once (normally straight from the
 * offline copy), keeps the bytes in memory and gives the book "blob:"
 * addresses for them. A blob address points at memory in this tab: opening
 * it never touches the network, so it works with or without a connection.
 *
 * Like a photocopy kept in your bag rather than a library book you have to
 * go and fetch each time.
 */
import { FONT_FILES, fontFileUrl } from './fonts'

export interface FontCacheOptions {
  files: readonly string[]
  /** Gets one file's bytes. */
  fetchFile: (file: string) => Promise<Blob>
  /** Turns bytes into an address the book's page can use. */
  createUrl: (blob: Blob) => string
  /** The site's address, for files we haven't copied (yet). */
  baseUrl: () => string
}

export interface FontCache {
  /** Copy any files not copied yet. Never throws; failed files are tried again next time. */
  load(): Promise<void>
  /** `load()`, but give up waiting after `ms` (the copying carries on in the background). */
  ready(ms: number): Promise<void>
  /** The address to use for a font file: the in-memory copy if we have it, otherwise the web address. */
  urlFor(file: string): string
  /** True once this file has been copied into memory. */
  hasCopy(file: string): boolean
  /** True once every file has been copied. */
  complete(): boolean
  /** Goes up each time new copies arrive, so the reader knows to rebuild its CSS. */
  version(): number
  /**
   * `urlFor` frozen as things stand now. It's a new function each time new
   * copies arrive, so React can treat it as a value that changes
   * (useSyncExternalStore + useMemo in the reader).
   */
  resolver(): (file: string) => string
  subscribe(listener: () => void): () => void
}

export function createFontCache({ files, fetchFile, createUrl, baseUrl }: FontCacheOptions): FontCache {
  const urls = new Map<string, string>()
  const listeners = new Set<() => void>()
  let version = 0
  let loading: Promise<void> | undefined
  const urlFor = (file: string) => urls.get(file) ?? fontFileUrl(baseUrl(), file)
  const freeze = () => {
    const copies = new Map(urls)
    return (file: string) => copies.get(file) ?? fontFileUrl(baseUrl(), file)
  }
  let resolver = freeze()

  const copy = async (file: string) => {
    try {
      const blob = await fetchFile(file)
      if (blob.size === 0) return false
      urls.set(file, createUrl(blob))
      return true
    } catch {
      return false // no connection and no offline copy: try again later
    }
  }

  const load = () => {
    loading ??= (async () => {
      const missing = files.filter((f) => !urls.has(f))
      const copied = await Promise.all(missing.map(copy))
      if (copied.some(Boolean)) {
        version++
        resolver = freeze()
        for (const listener of listeners) listener()
      }
    })().finally(() => {
      loading = undefined
    })
    return loading
  }

  return {
    load,
    ready: (ms) =>
      Promise.race([load(), new Promise<void>((resolve) => setTimeout(resolve, ms))]),
    urlFor,
    hasCopy: (file) => urls.has(file),
    complete: () => files.every((f) => urls.has(f)),
    version: () => version,
    resolver: () => resolver,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/** The app's one font cache. */
export const fontCache = createFontCache({
  files: FONT_FILES,
  fetchFile: async (file) => {
    const response = await fetch(fontFileUrl(window.location.origin, file))
    if (!response.ok) throw new Error(`Font ${file}: ${response.status}`)
    return response.blob()
  },
  createUrl: (blob) => URL.createObjectURL(blob),
  baseUrl: () => window.location.origin,
})

/**
 * Start copying the fonts as soon as the app opens, and finish the job if a
 * file failed and the connection comes back.
 */
export function startFontCache(target: Window = window) {
  void fontCache.load()
  target.addEventListener('online', () => {
    if (!fontCache.complete()) void fontCache.load()
  })
}
