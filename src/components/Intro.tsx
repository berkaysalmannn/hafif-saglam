import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Logo from './Logo'

const SHOW_MS = 1150
const FADE_MS = 260

/** A short branded opening over the app while the body map loads underneath. A tap skips it. */
export default function Intro() {
  const { t } = useTranslation()
  const [phase, setPhase] = useState<'show' | 'fade' | 'done'>(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'done' : 'show'))

  useEffect(() => {
    if (phase === 'done') return
    const timer = window.setTimeout(() => setPhase(phase === 'show' ? 'fade' : 'done'), phase === 'show' ? SHOW_MS : FADE_MS)
    return () => window.clearTimeout(timer)
  }, [phase])

  if (phase === 'done') return null
  return (
    <div
      aria-hidden
      onPointerDown={() => setPhase('fade')}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-bg transition-opacity duration-[260ms] ${phase === 'fade' ? 'pointer-events-none opacity-0' : ''}`}
    >
      <Logo animate className="size-36" />
      <p className="display intro-name mt-5 text-[3rem]">{t('app.name')}</p>
    </div>
  )
}
