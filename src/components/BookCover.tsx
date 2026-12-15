/**
 * A stand-in cover until Version 2 pulls real covers out of each EPUB.
 * The colour comes from the book's id, so each book keeps its own colour.
 */
// Gradients built around the brand: baby blue, navy and gold, plus a few
// calm neighbours so a shelf of books doesn't look identical.
const PALETTES = [
  ['#89cff0', '#1c6e9e'],
  ['#1c6e9e', '#0a2a43'],
  ['#ffc629', '#8c6400'],
  ['#4f8fb8', '#0a2a43'],
  ['#d9a521', '#5c4200'],
  ['#5fb3a9', '#14504a'],
]

export function BookCover({ id, title, className = '' }: { id: string; title: string; className?: string }) {
  const index = [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % PALETTES.length
  const [from, to] = PALETTES[index]
  return (
    <div
      className={`relative flex aspect-[2/3] shrink-0 items-end overflow-hidden rounded-md p-2 shadow-[0_8px_20px_-8px_rgba(0,0,0,0.45)] ${className}`}
      style={{ background: `linear-gradient(150deg, ${from}, ${to})` }}
      aria-hidden
    >
      <div className="absolute inset-y-0 left-0 w-1.5 bg-black/15" />
      <span className="line-clamp-4 font-serif text-[0.7rem] leading-tight font-semibold text-white/95">
        {title}
      </span>
    </div>
  )
}
