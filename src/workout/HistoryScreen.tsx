import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Confirm } from '../components/Dialog'
import Icon from '../components/Icon'
import { exportHistory } from '../lib/exportPdf'
import { EXERCISE_BY_ID } from '../lib/data'
import { exerciseName } from '../lib/exercises'
import { weightText } from '../lib/weight'
import { countDone, tonnage, useLogs, type Workout } from '../store/logs'
import { useSettings } from '../store/settings'
import { useUi } from '../store/ui'
import { setsText } from './summary'

const PAGE = 30

function Entry({ w, onDelete }: { w: Workout; onDelete: () => void }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const unit = useSettings((s) => s.unit)
  const date = new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }).format(w.start)
  const minutes = Math.max(1, Math.round(((w.end ?? w.start) - w.start) / 60_000))
  const kg = tonnage(w)
  return (
    <li>
      <details className="group">
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-3 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-semibold">{w.name || t('log.defaultName')}</span>
            <span className="block text-muted">{date}</span>
            <span className="flex flex-wrap gap-x-4 text-muted tabular-nums">
              <span>{new Intl.NumberFormat(lang, { style: 'unit', unit: 'minute' }).format(minutes)}</span>
              <span>{t('log.setCount', { count: countDone(w) })}</span>
              {kg > 0 && <span>{t('log.total', { value: weightText(kg, unit, lang, 0) })}</span>}
            </span>
          </span>
          <Icon name="down" className="size-5 shrink-0 text-muted group-open:rotate-180" />
        </summary>
        <dl className="space-y-3 pb-2">
          {w.items.map((it) => {
            const ex = EXERCISE_BY_ID[it.exId]
            return (
              ex && (
                <div key={it.uid}>
                  <dt className="font-medium">{exerciseName(ex)}</dt>
                  <dd className="text-muted tabular-nums">{setsText(it.sets, unit, lang)}</dd>
                </div>
              )
            )
          })}
        </dl>
        <button className="tap mb-3 -ml-3 rounded-full px-3 font-medium text-accent" onClick={onDelete}>
          {t('log.delete')}
        </button>
      </details>
    </li>
  )
}

export default function HistoryScreen() {
  const { t } = useTranslation()
  const { history, active, start, remove } = useLogs()
  const setView = useUi((s) => s.setProgramView)
  const openWorkout = useUi((s) => s.openWorkout)
  const [deleting, setDeleting] = useState<Workout | null>(null)
  const unit = useSettings((s) => s.unit)
  const [failed, setFailed] = useState(false)
  const [shown, setShown] = useState(PAGE)
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl px-4 pt-4 pb-12 sm:px-6">
        <button className="tap -ml-3 flex items-center gap-1 rounded-full px-3 font-medium text-accent" onClick={() => setView('plan')}>
          <Icon name="down" className="size-5 rotate-90" />
          {t('tabs.program')}
        </button>
        <h1 className="display mt-2 text-[2.4rem]">{t('log.history')}</h1>
        {!active && (
          <button
            className="tap mt-4 rounded-full border border-line px-6"
            onClick={() => {
              start('')
              openWorkout()
            }}
          >
            {t('log.startEmpty')}
          </button>
        )}
        {history.length > 0 && (
          <button
            className="tap mt-2 -ml-3 block rounded-full px-3 font-medium text-accent"
            onClick={() => {
              setFailed(false)
              exportHistory(history, unit).catch(() => setFailed(true))
            }}
          >
            {t('log.exportPdf')}
          </button>
        )}
        <p role="status" className={failed ? 'text-muted' : 'sr-only'}>
          {failed && t('prog.exportFailed')}
        </p>
        {history.length === 0 ? (
          <p className="mt-6 text-muted">{t('log.none')}</p>
        ) : (
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {history.slice(0, shown).map((w) => (
              <Entry key={w.id} w={w} onDelete={() => setDeleting(w)} />
            ))}
          </ul>
        )}
        {history.length > shown && (
          <button className="tap mt-3 rounded-full border border-line px-6" onClick={() => setShown((n) => n + PAGE)}>
            {t('log.older')}
          </button>
        )}
      </div>
      {deleting && (
        <Confirm title={t('log.deleteTitle')} body={t('log.deleteBody')} action={t('log.delete')} onYes={() => remove(deleting.id)} onClose={() => setDeleting(null)} />
      )}
    </div>
  )
}
