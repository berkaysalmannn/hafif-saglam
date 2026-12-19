import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import BodyAtlas from '../components/BodyAtlas'
import Legend from '../components/Legend'
import { EXERCISE_BY_ID } from '../lib/data'
import { LEVEL_VAR, volumeLevel } from '../lib/muscleColor'
import { MUSCLES, muscleLocal, muscleName } from '../lib/muscles'
import { shortLatin } from '../lib/muscleLatin'
import { weeklyVolume, type Program } from '../store/programs'
import { useSettings } from '../store/settings'

const PREVIEW = 8

/** How much the whole week trains each muscle, on the body and as a list. */
export default function WeekVolume({ program }: { program: Program }) {
  const { t, i18n } = useTranslation()
  const theme = useSettings((s) => s.theme)
  const [all, setAll] = useState(false)
  const volume = useMemo(() => weeklyVolume(program, (id) => EXERCISE_BY_ID[id]?.m), [program])
  const levels = useMemo(() => Object.fromEntries(Object.entries(volume).map(([m, v]) => [m, volumeLevel(v)])), [volume])
  const worked = Object.entries(volume).sort((a, b) => b[1] - a[1])
  const idle = MUSCLES.filter((m) => !volume[m.id])
  const num = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 })

  return (
    <section aria-labelledby="week-volume">
      <h2 id="week-volume" className="text-lg font-semibold">
        {t('prog.volume')}
      </h2>
      <p className="text-sm text-muted">{t('prog.volumeNote')}</p>
      <div className="mx-auto mt-3 grid max-w-md grid-cols-2 gap-2">
        {(['front', 'back'] as const).map((v) => (
          <figure key={v}>
            <BodyAtlas view={v} size="sm" levels={levels} theme={theme} label={t(`map.${v}`)} />
            <figcaption className="mt-1 text-center text-sm text-muted">{t(`map.${v}`)}</figcaption>
          </figure>
        ))}
      </div>
      <Legend className="mt-3" kind="volume" />
      {worked.length > 0 && (
        <>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {(all ? worked : worked.slice(0, PREVIEW)).map(([m, v]) => (
              <li key={m} className="flex min-h-11 items-center gap-3 py-1">
                <span className="size-3 shrink-0 rounded-full" style={{ background: `var(${LEVEL_VAR[volumeLevel(v)]})` }} aria-hidden />
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span>{shortLatin(muscleName(m))}</span>
                  <span className="text-sm text-muted">{muscleLocal(m, i18n.language)}</span>
                </span>
                <span className="text-right tabular-nums">
                  {t('prog.setsValue', { value: num.format(v) })}
                  <span className="block text-sm text-muted">{t(`levelShort.${volumeLevel(v)}`)}</span>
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
    </section>
  )
}
