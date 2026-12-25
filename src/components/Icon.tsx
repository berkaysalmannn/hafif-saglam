const PATHS = {
  map: 'M12 3a2.2 2.2 0 1 1 0 4.4A2.2 2.2 0 0 1 12 3Zm-5 6.5h10M12 9.5v5.5m0 0-3 6m3-6 3 6M7 9.5l-1.5 5M17 9.5l1.5 5',
  exercises: 'M3 10v4m3-6v8m0-4h12m0-4v8m3-6v4',
  program: 'M4 6h16M4 12h16M4 18h10M18 16v4m-2-2h4',
  settings: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm8-3.5-2.1.7-.6 1.5 1 2-1.8 1.8-2-1-1.5.6L12.3 20h-2.6l-.7-2.1-1.5-.6-2 1L3.7 16.5l1-2-.6-1.5L2 12.3V9.7l2.1-.7.6-1.5-1-2L5.5 3.7l2 1 1.5-.6.7-2.1h2.6l.7 2.1 1.5.6 2-1 1.8 1.8-1 2 .6 1.5 2.1.7Z',
  close: 'M6 6l12 12M18 6 6 18',
  flip: 'M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4',
  layers: 'M12 3 3 8l9 5 9-5-9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  down: 'm6 9 6 6 6-6',
  trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5M10.5 11v5M13.5 11v5',
  play: 'M8 5.5v13l10.5-6.5L8 5.5Z',
  pause: 'M8.5 6v12M15.5 6v12',
  grip: 'M5 9h14M5 15h14',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
} as const

export type IconName = keyof typeof PATHS

export default function Icon({ name, className = 'size-6' }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  )
}
