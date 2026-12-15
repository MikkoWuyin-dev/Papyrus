/**
 * A book's cover: the real picture from the EPUB when it has one,
 * otherwise a stand-in with the title on a gradient.
 *
 * The picture is stored as a Blob (raw file data). To show it we ask the
 * browser for a temporary address (`URL.createObjectURL`) and hand that to
 * an <img>. The address is kept for each book while the app is open, so
 * coming back to the library draws the real cover straight away (the cover
 * needs to be there at once for the page-to-cover morph). It's released
 * when the book is removed or its cover changes.
 */
import { useState } from 'react'
import { coverUrl } from '../lib/coverUrls'

// Gradients built around the brand: lapis and gold, plus a few calm
// neighbours so a shelf of books doesn't look identical.
const PALETTES = [
  ['#8eabff', '#2f5bbf'],
  ['#2f5bbf', '#1e3a7a'],
  ['#e0b04a', '#7a5800'],
  ['#5b7fd6', '#16294f'],
  ['#c9963a', '#5c4200'],
  ['#5fb3a9', '#14504a'],
]

const frame = 'relative aspect-[2/3] shrink-0 overflow-hidden rounded-md shadow-[0_8px_20px_-8px_rgba(0,0,0,0.45)]'

export function BookCover({
  id,
  title,
  image,
  className = '',
}: {
  id: string
  title: string
  image?: Blob
  className?: string
}) {
  const url = image ? coverUrl(id, image) : null
  // Which address failed to load, if any, so a new picture gets a fresh try.
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)
  const broken = url !== null && url === brokenUrl

  if (url && !broken) {
    return (
      <div className={`${frame} bg-default ${className}`}>
        <img
          src={url}
          alt=""
          className="size-full object-cover"
          onError={() => setBrokenUrl(url)}
        />
        {/* A soft line down the left edge, like a book's spine. */}
        <div aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-black/15" />
      </div>
    )
  }

  const index = [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % PALETTES.length
  const [from, to] = PALETTES[index]
  return (
    <div
      className={`${frame} flex items-end p-2 ${className}`}
      style={{ background: `linear-gradient(150deg, ${from}, ${to})` }}
      aria-hidden
    >
      <div className="absolute inset-y-0 left-0 w-1.5 bg-black/15" />
      {/*
        White text on the paler gradients (bright lapis, gold) is too faint to
        read, so a soft shadow rises from the bottom behind the title. The
        colours above it stay as they are.
      */}
      <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/60 to-transparent" />
      <span className="relative line-clamp-4 font-serif text-xs leading-tight font-semibold text-balance text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.4)]">
        {title}
      </span>
    </div>
  )
}
