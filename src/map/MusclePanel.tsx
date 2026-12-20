import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from '../components/Icon'
import LevelBar from '../components/LevelBar'
import { EXERCISES } from '../lib/data'
import { exerciseName, exercisesFor } from '../lib/exercises'
import { useExerciseText } from '../lib/text'
import { useUi } from '../store/ui'
import { muscleLevel, LEVEL_VAR, type Level } from '../lib/muscleColor'
import { MUSCLE_BY_ID, muscleLocal, muscleName } from '../lib/muscles'
import { shortLatin } from '../lib/muscleLatin'

const SECTIONS: Exclude<Level, 'none'>[] = ['high', 'mid', 'low']

export default function MusclePanel({ id, onClose }: { id: string; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const [eq, setEq] = useState<string | null>(null)
  const { text } = useExerciseText(lang)
  const openExercise = useUi((s) => s.openExercise)
  const all = useMemo(() => exercisesFor(id, EXERCISES), [id])
  const equipment = useMemo(() => [...new Set(all.map((e) => e.eq))], [all])
  const list = eq ? all.filter((e) => e.eq === eq) : all
  const muscle = MUSCLE_BY_ID[id]

  return (
    <section className="flex min-h-0 flex-1 flex-col" aria-labelledby="muscle-title">
      <header className="flex items-start gap-3 px-5 pt-4 pb-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">{t(`groups.${muscle.group}`)}</p>
          <h2 id="muscle-title" className="display text-[2rem] leading-none text-ink">
            {shortLatin(muscleName(id))}
          </h2>
          {muscleName(id) !== shortLatin(muscleName(id)) && (
            <p className="mt-1 text-sm text-ink/80 italic">{muscleName(id).slice(shortLatin(muscleName(id)).length).trim()}</p>
          )}
          <p className="mt-0.5 text-sm text-muted">{muscleLocal(id, lang)}</p>
        </div>
        <button className="tap -mr-2 grid place-items-center rounded-full text-muted hover:bg-bg" onClick={onClose} aria-label={t('panel.close')}>
          <Icon name="close" />
        </button>
      </header>

      {equipment.length > 1 && (
        <div className="flex shrink-0 gap-2 no-bar overflow-x-auto px-5 pb-3" role="group" aria-label={t('panel.equipment')}>
          {[null, ...equipment].map((e) => (
            <button
              key={e ?? 'all'}
              onClick={() => setEq(e)}
              aria-pressed={eq === e}
              className={`tap shrink-0 rounded-full border px-4 text-[15px] ${
                eq === e ? 'border-accent bg-accent text-accent-ink' : 'border-line text-ink'
              }`}
            >
              {e ? t(`eq.${e}`) : t('panel.all')}
            </button>
          ))}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6">
        <p className="mb-2 text-sm text-muted">{t('panel.worksThis')}</p>
        {SECTIONS.map((level) => {
          const rows = list.filter((e) => muscleLevel(e.m[id]) === level)
          return (
            <div key={level} className="border-t border-line py-3">
              <h3 className="mb-1 flex items-center gap-2 font-semibold">
                <span className="size-3 rounded-full" style={{ background: `var(${LEVEL_VAR[level]})` }} aria-hidden />
                {t(`level.${level}`)}
                <span className="font-normal text-muted">{rows.length}</span>
              </h3>
              {rows.length === 0 ? (
                <p className="py-1 text-sm text-muted">{t('panel.empty')}</p>
              ) : (
                <ul>
                  {rows.map((e) => (
                    <li key={e.id}>
                      <button
                        onClick={() => openExercise(e.id)}
                        className="-mx-2 flex min-h-12 w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-1 text-left hover:bg-bg"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{exerciseName(e, lang, text ?? undefined)}</span>
                          <span className="block text-sm text-muted">{t(`eq.${e.eq}`)}</span>
                        </span>
                        <LevelBar score={e.m[id]} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
        <p className="pt-2 text-sm text-muted">{t('panel.estimate')}</p>
      </div>
    </section>
  )
}
