/** The mark: an H that is also a dumbbell. The tall plates are the stems, the bar is the crossbar. */
export default function Logo({ className = 'size-10', animate = false }: { className?: string; animate?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={`${className} fill-accent ${animate ? 'logo-load' : ''}`}>
      <rect className="logo-bar" x="3" y="44" width="94" height="12" rx="4" />
      <g className="logo-left">
        <rect x="11" y="30" width="10" height="40" rx="4" />
        <rect x="24" y="14" width="15" height="72" rx="5" />
      </g>
      <g className="logo-right">
        <rect x="61" y="14" width="15" height="72" rx="5" />
        <rect x="79" y="30" width="10" height="40" rx="4" />
      </g>
    </svg>
  )
}
