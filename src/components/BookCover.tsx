/**
 * A book's cover: the real picture from the EPUB when it has one,
 * otherwise a stand-in with the title on a gradient.
 *
 * The picture is stored as a Blob (raw file data). To show it we ask the
 * browser for a temporary address (`URL.createObjectURL`) and hand that to
 * an <img>. Those addresses hold on to memory until released, so we
 * release it when the cover leaves the screen.
 */
import { useEffect, useState } from 'react'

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
  const [url, setUrl] = useState<string | null>(null)
  const [broken, setBroken] = useState(false)

  useEffect(() => {
    if (!image) return
    const objectUrl = URL.createObjectURL(image)
    // The object URL is outside React (the browser owns it), so an effect is
    // the right place: make it, show it, and release it on the way out.
    // oxlint-disable-next-line react/set-state-in-effect
    setUrl(objectUrl)
    setBroken(false)
    return () => {
      URL.revokeObjectURL(objectUrl)
      setUrl(null)
    }
  }, [image])

  if (url && !broken) {
    return (
      <div className={`${frame} bg-default ${className}`}>
        <img
          src={url}
          alt=""
          className="size-full object-cover"
          loading="lazy"
          decoding="async"
          onError={() => setBroken(true)}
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
