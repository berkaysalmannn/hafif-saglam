import { useDeferredValue, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Dialog from '../components/Dialog'
import Icon from '../components/Icon'
import { MuscleDots, useExerciseIndex } from '../components/exerciseParts'
import { EXERCISES } from '../lib/data'
import { exercisesFor, exerciseName } from '../lib/exercises'
import { MUSCLES, MUSCLE_GROUPS, muscleLocal, muscleName } from '../lib/muscles'
import { shortLatin } from '../lib/muscleLatin'
import { search } from '../lib/search'

/** Search sheet that stays open, so a whole day can be filled in one go. */
export default function ExercisePicker({ title, onAdd, onClose }: { title: string; onAdd: (id: string) => void; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const index = useExerciseIndex(lang)
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState('')
  const [added, setAdded] = useState<Record<string, number>>({})
  const deferred = useDeferredValue(query)

  const list = useMemo(() => {
    if (deferred.trim()) return search(index, deferred).filter((e) => !muscle || e.m[muscle] >= 4)
    if (muscle) return exercisesFor(muscle, EXERCISES).filter((e) => e.m[muscle] >= 4)
    return EXERCISES.filter((e) => !e.base)
  }, [index, deferred, muscle])
  const total = Object.values(added).reduce((a, b) => a + b, 0)

  return (
    <Dialog title={title} onClose={onClose} tall>
      <div className="flex flex-col gap-2 px-5 pb-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('ex.search')}
          aria-label={t('ex.searchLabel')}
          autoComplete="off"
          className="tap w-full rounded-full border border-line bg-surface-2 px-5 text-base text-ink placeholder:text-muted"
        />
        <select
          value={muscle}
          onChange={(e) => setMuscle(e.target.value)}
          aria-label={t('ex.muscle')}
          className={`tap w-full rounded-[var(--radius-s)] border bg-surface-2 px-3 text-base text-ink ${muscle ? 'border-accent' : 'border-line'}`}
        >
          <option value="">{t('ex.anyMuscle')}</option>
          {MUSCLE_GROUPS.map((g) => (
            <optgroup key={g} label={t(`groups.${g}`)}>
              {MUSCLES.filter((m) => m.group === g).map((m) => (
                <option key={m.id} value={m.id}>
                  {shortLatin(muscleName(m.id))} ({muscleLocal(m.id, lang)})
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto border-t border-line px-5">
        {list.length === 0 && <li className="py-8 text-muted">{t('ex.none')}</li>}
        {list.map((e) => (
          <li key={e.id}>
            <button
              className="flex min-h-14 w-full items-center gap-3 py-2.5 text-left"
              aria-label={t('prog.addNamed', { name: exerciseName(e) })}
              onClick={() => {
                onAdd(e.id)
                setAdded((a) => ({ ...a, [e.id]: (a[e.id] ?? 0) + 1 }))
              }}
            >
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{exerciseName(e)}</span>
                <MuscleDots e={e} />
              </span>
              <span className={`grid size-10 shrink-0 place-items-center rounded-full ${added[e.id] ? 'bg-accent text-accent-ink' : 'bg-accent-soft text-accent'}`}>
                <Icon name={added[e.id] ? 'check' : 'plus'} className="size-5" />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-3 border-t border-line px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <span className="text-muted" aria-live="polite">
          {total > 0 && t('prog.addedCount', { count: total })}
        </span>
        <button className="tap rounded-full bg-accent px-6 font-medium text-accent-ink" onClick={onClose}>
          {t('prog.done')}
        </button>
      </div>
    </Dialog>
  )
}
