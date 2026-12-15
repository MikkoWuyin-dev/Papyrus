/**
 * The Papyrus logo: Thoth's sacred ibis standing on a standard.
 *
 * It's our own drawing of the Egyptian hieroglyph Gardiner G26 ("sacred
 * ibis on a standard"), which Egyptians wrote to mean the ibis and Thoth,
 * the god of writing and knowledge.
 *
 * The colours come from CSS variables (--logo-ibis, --logo-gold in
 * index.css), so the same drawing turns deep lapis + gold on light pages and
 * bright lapis + gold on dark ones. The same drawing lives as standalone
 * files in public/logo-light.svg, public/logo-dark.svg and public/favicon.svg.
 */
import type { SVGProps } from 'react'

export function Logo({ title = 'Papyrus', ...props }: SVGProps<SVGSVGElement> & { title?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={32} height={32} role="img" aria-label={title} {...props}>
      {/* The standard (Gardiner R12): a carrying pole with a perch on top */}
      <g fill="var(--logo-gold)">
        <rect x="12" y="42" width="38" height="3.6" rx="1.8" />
        <rect x="29.2" y="44" width="3.6" height="18" rx="1.8" />
        <path d="M18 45.4H29.4V54C24.4 53.6 19.8 50.6 18 45.4Z" />
      </g>
      {/* The sacred ibis, facing right */}
      <g fill="var(--logo-ibis)">
        <path d="M8.5 39.5C10.8 33.6 15.4 25.4 24.2 21.4C30.6 18.5 36.2 19 38.8 22.6C40.8 25.9 38.6 31.2 32 33.6C27.6 35.2 22.6 35 18.6 35.9C14.8 36.8 11.4 38.2 8.5 39.5Z" />
        <circle cx="42.4" cy="10.4" r="3.4" />
      </g>
      <g fill="none" stroke="var(--logo-ibis)" strokeLinecap="round" strokeLinejoin="round">
        <path d="M36.4 22.6C39.8 18.6 38.4 13.8 41.6 10.8" strokeWidth="3.8" />
        <path d="M44.8 10C50.8 10.2 55.2 15.6 57 24.2" strokeWidth="2.4" />
        <path d="M27.6 34L25.6 42M32.4 33L34.2 42" strokeWidth="2.4" />
      </g>
      <circle cx="43.1" cy="9.8" r="1.05" fill="var(--logo-gold)" />
    </svg>
  )
}
