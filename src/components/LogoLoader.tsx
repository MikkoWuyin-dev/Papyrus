/**
 * The logo for waits inside the app (a book opening). The ibis is already
 * perched on its standard and bobs its head while you wait. (The flight in
 * is only for the loading screen in index.html, where it can always finish
 * landing; here the wait can end at any moment.) It uses index.html's .pl-*
 * styles, so it always matches the loading screen.
 *
 * Like the loading screen, it stays invisible for the first quarter second,
 * so a book that opens quickly never flashes it.
 */
export function LogoLoader({ label }: { label: string }) {
  return (
    <div className="pl text-sm" role="status">
      <svg viewBox="0 0 64 64" aria-hidden="true" style={{ width: 64, height: 64 }}>
        <g fill="var(--pg)">
          <rect x="12" y="42" width="38" height="3.6" rx="1.8" />
          <rect x="29.2" y="44" width="3.6" height="18" rx="1.8" />
          <path d="M18 45.4H29.4V54C24.4 53.6 19.8 50.6 18 45.4Z" />
        </g>
        <path
          fill="var(--pi)"
          d="M8.5 39.5C10.8 33.6 15.4 25.4 24.2 21.4C30.6 18.5 36.2 19 38.8 22.6C40.8 25.9 38.6 31.2 32 33.6C27.6 35.2 22.6 35 18.6 35.9C14.8 36.8 11.4 38.2 8.5 39.5Z"
        />
        <path
          fill="none"
          stroke="var(--pi)"
          strokeWidth="2.4"
          strokeLinecap="round"
          d="M27.6 34L25.6 42M32.4 33L34.2 42"
        />
        <g className="pl-head" style={{ animationDelay: '400ms' }}>
          <path fill="none" stroke="var(--pi)" strokeWidth="3.8" strokeLinecap="round" d="M36.4 22.6C39.8 18.6 38.4 13.8 41.6 10.8" />
          <circle fill="var(--pi)" cx="42.4" cy="10.4" r="3.4" />
          <path fill="none" stroke="var(--pi)" strokeWidth="2.4" strokeLinecap="round" d="M44.8 10C50.8 10.2 55.2 15.6 57 24.2" />
          <circle cx="43.1" cy="9.8" r="1.05" fill="var(--pg)" />
        </g>
      </svg>
      <span className="text-muted">{label}</span>
    </div>
  )
}
