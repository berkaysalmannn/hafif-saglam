import { useTranslation } from 'react-i18next'
import { useLogs } from '../store/logs'
import type { Day } from '../store/programs'
import { useUi } from '../store/ui'

/** Start (or return to) a workout, and the way to past ones. `day` is left out when there is nothing to start. */
export default function StartRow({ day, name = '' }: { day?: Day; name?: string }) {
  const { t } = useTranslation()
  const active = useLogs((s) => !!s.active)
  const start = useLogs((s) => s.start)
  const setView = useUi((s) => s.setProgramView)
  const openWorkout = useUi((s) => s.openWorkout)
  return (
    <div className="my-4 flex flex-wrap gap-2">
      {day && !active && (
        <button
          className="tap grow rounded-full bg-accent px-6 font-medium whitespace-nowrap text-accent-ink"
          onClick={() => {
            start(name, day)
            openWorkout()
          }}
        >
          {t('log.start')}
        </button>
      )}
      <button className="tap grow rounded-full border border-line px-6 whitespace-nowrap sm:grow-0" onClick={() => setView('history')}>
        {t('log.history')}
      </button>
    </div>
  )
}
