/** Small line icons used around the app (24×24, drawn with the current text colour). */
import type { SVGProps } from 'react'

const base = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

type IconProps = SVGProps<SVGSVGElement>

export const ChevronLeft = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M15 18l-6-6 6-6" />
  </svg>
)

export const ChevronRight = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M9 18l6-6-6-6" />
  </svg>
)

export const ListIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <circle cx="4.5" cy="6" r="0.8" fill="currentColor" />
    <circle cx="4.5" cy="12" r="0.8" fill="currentColor" />
    <circle cx="4.5" cy="18" r="0.8" fill="currentColor" />
  </svg>
)

export const GridIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
  </svg>
)

export const SunIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
)

export const MoonIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
)

export const PlusIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export const CloseIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
)

export const BookIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" />
    <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
  </svg>
)

/** Two lines, like Vercel's mobile menu button. */
export const MenuIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M5 9h14M5 15h14" />
  </svg>
)

export const LibraryIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M5 4v16M9 4v16M13.5 4.5l5 15" />
  </svg>
)

export const TrashIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </svg>
)

export const CheckIcon = (p: IconProps) => (
  <svg {...base} strokeWidth={2.4} {...p}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

/** "Aa": text settings. */
export const TextSettingsIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M3 18l5-12 5 12M4.7 14h6.6" />
    <path d="M20.5 18v-5.2a2.8 2.8 0 0 0-5.3-1.2M20.5 15.3c-.6-.5-1.5-.8-2.5-.8-1.7 0-3 .9-3 2s1.3 1.9 3 1.7c1.3-.1 2.5-1 2.5-2.9" />
  </svg>
)

/** A ribbon bookmark. */
export const BookmarkIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" />
  </svg>
)

/** A ribbon bookmark with a plus: "bookmark this spot". */
export const BookmarkPlusIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" />
    <path d="M12 7.5v5M9.5 10h5" />
  </svg>
)

export const ArrowUpIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M12 19V5M5.5 11.5L12 5l6.5 6.5" />
  </svg>
)

export const PlayIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M7 4.5v15l12.5-7.5z" fill="currentColor" />
  </svg>
)

export const PauseIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M8 5v14M16 5v14" strokeWidth={3} />
  </svg>
)

export const MinusIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M5 12h14" />
  </svg>
)

/** Lines of text with an arrow moving down past them: auto scroll. */
export const AutoScrollIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M4 5h9M4 10h9M4 15h6" />
    <path d="M18 4v15M14.5 15.5L18 19l3.5-3.5" />
  </svg>
)

export const InstallIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5" />
    <path d="M5 19h14" />
  </svg>
)
