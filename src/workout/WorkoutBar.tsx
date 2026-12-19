import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useNow } from '../lib/useNow'
import { clock } from '../lib/week'
import { useLogs } from '../store/logs'
import { useUi } from '../store/ui'

/** How long "Rest is over" stays on screen. */
const OVER_MS = 10_000

/** Buzzes when the rest ends and keeps the screen on until then. */
function useRestAlarm(until: number | undefined) {
  useEffect(() => {
    if (!until || until <= Date.now()) return
    let lock: WakeLockSentinel | undefined
    let closed = false
    const release = () => {
      closed = true
      void lock?.release().catch(() => undefined)
    }
    navigator.wakeLock
      ?.request('screen')
      .then((l) => {
        lock = l
        if (closed) release()
      })
      .catch(() => undefined)
    const timer = setTimeout(() => {
      // A timer that was held back while the app was hidden should not buzz long after the fact.
      if (Date.now() - until < 3000) navigator.vibrate?.([250, 120, 250])
      release()
    }, until - Date.now())
    return () => {
      clearTimeout(timer)
      release()
    }
  }, [until])
}

/** Sits above the tab bar during a workout: the rest timer, and the way back from other screens. */
export default function WorkoutBar() {
  const { t } = useTranslation()
  const active = useLogs((s) => s.active)
  const rest = useLogs((s) => s.rest)
  const shiftRest = useLogs((s) => s.shiftRest)
  const endRest = useLogs((s) => s.endRest)
  const inside = useUi((s) => s.tab === 'program' && s.programView === 'workout')
  const openWorkout = useUi((s) => s.openWorkout)
  const now = useNow(!!active)
  useRestAlarm(rest?.until)

  if (!active) return null
  const left = rest ? Math.ceil((rest.until - now) / 1000) : 0
  const over = !!rest && left <= 0 && now - rest.until < OVER_MS
  const resting = left > 0
  if (inside && !resting && !over) return null

  const round = 'tap shrink-0 rounded-full border border-line px-3 font-medium tabular-nums'
  return (
    <section aria-label={t('log.inProgress')} className="z-10 shrink-0 border-t border-line bg-surface px-4 py-2 sm:px-6">
      <div className="mx-auto flex max-w-3xl items-center gap-2">
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm text-muted" role="status">
            {over ? t('log.restOver') : resting ? t('prog.rest') : t('log.inProgress')}
          </p>
          <p className={`display text-[1.7rem] tabular-nums ${over ? 'text-accent' : ''}`} aria-live="off">
            {clock(resting ? left : over ? 0 : Math.max(0, Math.floor((now - active.start) / 1000)))}
          </p>
        </div>
        {inside ? (
          resting && (
            <>
              <button className={round} aria-label={t('log.less15')} onClick={() => shiftRest(-15)}>
                −15
              </button>
              <button className={round} aria-label={t('log.more15')} onClick={() => shiftRest(15)}>
                +15
              </button>
              <button className="tap shrink-0 rounded-full bg-accent px-4 font-medium text-accent-ink" onClick={endRest}>
                {t('log.skip')}
              </button>
            </>
          )
        ) : (
          <button className="tap shrink-0 rounded-full bg-accent px-5 font-medium text-accent-ink" onClick={openWorkout}>
            {t('log.resume')}
          </button>
        )}
      </div>
    </section>
  )
}
