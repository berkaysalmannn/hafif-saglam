/** The mark: an M that is also a dumbbell, leaning forward. Same shapes in index.html and scripts/make-icons.mjs. */
export default function Logo({ className = 'size-10', animate = false }: { className?: string; animate?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={`${className} overflow-visible fill-accent ${animate ? 'logo-load' : ''}`}>
      <g transform="translate(2 0) skewX(-8)">
        <g className="logo-bar">
          <rect x="8" y="44" width="22" height="12" rx="3" />
          <rect x="80" y="44" width="22" height="12" rx="3" />
          <path d="M36 12H45L55 42 65 12H74V34L59 74H51L36 34Z" />
        </g>
        <g className="logo-left">
          <rect x="14" y="30" width="10" height="40" rx="3" />
          <rect x="27" y="12" width="15" height="76" rx="4" />
        </g>
        <g className="logo-right">
          <rect x="68" y="12" width="15" height="76" rx="4" />
          <rect x="86" y="30" width="10" height="40" rx="3" />
        </g>
      </g>
    </svg>
  )
}
