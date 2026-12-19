import { useEffect, useState } from 'react'
import { styleSystemBars } from './native'
import { useSettings } from '../store/settings'

const media = () => window.matchMedia('(prefers-color-scheme: dark)')

/** Applies the theme to <html> and returns the resolved theme. */
export function useAppliedTheme(): 'light' | 'dark' {
  const pref = useSettings((s) => s.theme)
  const [systemDark, setSystemDark] = useState(() => media().matches)
  useEffect(() => {
    const mq = media()
    const on = () => setSystemDark(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const resolved = pref === 'system' ? (systemDark ? 'dark' : 'light') : pref
  useEffect(() => {
    document.documentElement.dataset.theme = resolved
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim())
    styleSystemBars(resolved)
  }, [resolved])
  return resolved
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
