import { useTranslation } from 'react-i18next'
import { bestSet, sessionsOf, useLogs } from '../store/logs'
import { useSettings } from '../store/settings'
import { setsText } from './summary'

const SHOWN = 5

/** Best set and the latest workouts for one exercise. Renders nothing until it has been logged. */
export default function ExerciseRecords({ id }: { id: string }) {
  const { t, i18n } = useTranslation()
  const history = useLogs((s) => s.history)
  const unit = useSettings((s) => s.unit)
  const sessions = sessionsOf(history, id)
  const best = bestSet(sessions.flatMap((s) => s.sets))
  if (!best) return null
  const day = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold">{t('log.records')}</h2>
      <p className="mt-1">
        <span className="text-muted">{t('log.best')}</span> <span className="font-semibold tabular-nums">{setsText([best], unit, i18n.language)}</span>
      </p>
      <dl className="mt-3 divide-y divide-line border-y border-line">
        {sessions.slice(0, SHOWN).map((s) => (
          <div key={s.start} className="flex flex-wrap justify-between gap-x-4 py-3">
            <dt className="text-muted">{day.format(s.start)}</dt>
            <dd className="tabular-nums">{setsText(s.sets, unit, i18n.language)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
