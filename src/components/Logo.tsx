/** The mark: an H that is also a dumbbell, leaning forward. Same shapes in index.html and scripts/make-icons.mjs. */
export default function Logo({ className = 'size-10', animate = false }: { className?: string; animate?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={`${className} overflow-visible fill-accent ${animate ? 'logo-load' : ''}`}>
      <g transform="translate(2 0) skewX(-8)">
        <rect className="logo-bar" x="8" y="44" width="94" height="12" rx="3" />
        <g className="logo-left">
          <rect x="16" y="30" width="10" height="40" rx="3" />
          <rect x="29" y="12" width="16" height="76" rx="4" />
        </g>
        <g className="logo-right">
          <rect x="65" y="12" width="16" height="76" rx="4" />
          <rect x="84" y="30" width="10" height="40" rx="3" />
        </g>
      </g>
    </svg>
  )
}
