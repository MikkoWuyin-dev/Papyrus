/**
 * A stand-in cover until Version 2 pulls real covers out of each EPUB.
 * The colour comes from the book's id, so each book keeps its own colour.
 */
const PALETTES = [
  ['#f97316', '#9a3412'],
  ['#0ea5e9', '#1e3a8a'],
  ['#10b981', '#065f46'],
  ['#e11d48', '#7f1d1d'],
  ['#8b5cf6', '#3b0764'],
  ['#f59e0b', '#78350f'],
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
