import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import BodyAtlas from '../components/BodyAtlas'
import Legend from '../components/Legend'
import { EXERCISE_BY_ID } from '../lib/data'
import { LEVEL_VAR } from '../lib/muscleColor'
import { MUSCLES, muscleLocal, muscleName } from '../lib/muscles'
import { shortLatin } from '../lib/muscleLatin'
import { stimulusLevel } from '../lib/stimulus'
import { loggedWeek, useLogs } from '../store/logs'
import { plannedWeek, type Program } from '../store/programs'
import { useSettings } from '../store/settings'

const PREVIEW = 8
const scores = (id: string) => EXERCISE_BY_ID[id]?.m

/** How much a week trains each muscle, on the body and as a list: as planned, or as really done. */
export default function WeekVolume({ program }: { program: Program }) {
  const { t, i18n } = useTranslation()
  const theme = useSettings((s) => s.theme)
  const history = useLogs((s) => s.history)
  const [all, setAll] = useState(false)
  const [source, setSource] = useState<'plan' | 'done'>('plan')
  const done = source === 'done' && history.length > 0
  const week = useMemo(() => (done ? loggedWeek(history, scores) : plannedWeek(program, scores)), [done, history, program])
  const levels = useMemo(() => Object.fromEntries(Object.entries(week).map(([m, v]) => [m, stimulusLevel(v)])), [week])
  const worked = Object.entries(week).sort((a, b) => b[1].sets - a[1].sets)
  const idle = MUSCLES.filter((m) => !week[m.id])
  const num = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 })

  return (
    <section aria-labelledby="week-volume">
      <h2 id="week-volume" className="text-lg font-semibold">
        {t('prog.volume')}
      </h2>
      {history.length > 0 && (
        <div role="radiogroup" aria-label={t('prog.volume')} className="mt-2 flex flex-wrap gap-2">
          {(['plan', 'done'] as const).map((v) => (
            <button
              key={v}
              role="radio"
              aria-checked={(v === 'done') === done}
              onClick={() => setSource(v)}
              className={`tap rounded-full border px-4 ${(v === 'done') === done ? 'border-accent bg-accent text-accent-ink' : 'border-line'}`}
            >
              {t(v === 'plan' ? 'prog.planned' : 'prog.last7')}
            </button>
          ))}
        </div>
      )}
      <div className="mx-auto mt-3 grid max-w-md grid-cols-2 gap-2">
        {(['front', 'back'] as const).map((v) => (
          <figure key={v}>
            <BodyAtlas view={v} size="sm" levels={levels} theme={theme} label={t(`map.${v}`)} />
            <figcaption className="mt-1 text-center text-sm text-muted">{t(`map.${v}`)}</figcaption>
          </figure>
        ))}
      </div>
      <Legend className="mt-3" kind="volume" />
      {done && worked.length === 0 && <p className="mt-4 text-muted">{t('prog.noneLast7')}</p>}
      {worked.length > 0 && (
        <>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {(all ? worked : worked.slice(0, PREVIEW)).map(([m, v]) => (
              <li key={m} className="flex min-h-11 items-center gap-3 py-1.5">
                <span className="size-3 shrink-0 rounded-full" style={{ background: `var(${LEVEL_VAR[stimulusLevel(v)]})` }} aria-hidden />
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span>{shortLatin(muscleName(m))}</span>
                  <span className="text-sm text-muted">{muscleLocal(m, i18n.language)}</span>
                </span>
                <span className="text-right leading-tight tabular-nums">
                  {t('prog.setsValue', { value: num.format(v.sets) })}
                  <span className="block text-sm text-muted">
                    {t('prog.dayCount', { count: v.days })}
                    {v.rir !== null && `, RIR ${num.format(v.rir)}`}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {worked.length > PREVIEW && (
            <button className="tap font-medium text-accent" onClick={() => setAll(!all)}>
              {all ? t('prog.showLess') : t('prog.showAll', { count: worked.length })}
            </button>
          )}
          {idle.length > 0 && (
            <p className="mt-2 text-muted">
              {t('prog.idle')} <span className="text-ink">{idle.map((m) => muscleLocal(m.id, i18n.language)).join(', ')}</span>
            </p>
          )}
        </>
      )}
      <details className="group mt-2">
        <summary className="tap flex cursor-pointer items-center font-medium text-accent">{t('prog.howCounted')}</summary>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
          {(['share', 'failure', 'spread', 'goal', 'source'] as const).map((k) => (
            <li key={k}>{t(`count.${k}`)}</li>
          ))}
        </ul>
      </details>
    </section>
  )
}
