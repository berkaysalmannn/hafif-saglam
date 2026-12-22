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

interface Props {
  title: string
  /** Exercises already on the day. */
  selected: string[]
  /** Selected exercises that must stay, such as ones with logged sets. */
  locked?: string[]
  onToggle: (id: string, on: boolean) => void
  onClose: () => void
}

/** Search sheet that stays open, so a whole day can be filled in one go. A second tap takes the exercise off again. */
export default function ExercisePicker({ title, selected, locked = [], onToggle, onClose }: Props) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const index = useExerciseIndex(lang)
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState('')
  const deferred = useDeferredValue(query)

  const list = useMemo(() => {
    if (deferred.trim()) return search(index, deferred).filter((e) => !muscle || e.m[muscle] >= 4)
    if (muscle) return exercisesFor(muscle, EXERCISES).filter((e) => e.m[muscle] >= 4)
    return EXERCISES.filter((e) => !e.base)
  }, [index, deferred, muscle])
  const total = new Set(selected).size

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
          className={`tap w-full rounded-[var(--radius-s)] border bg-surface-2 select pl-3 text-base text-ink ${muscle ? 'border-accent' : 'border-line'}`}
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
        {list.map((e) => {
          const on = selected.includes(e.id)
          return (
          <li key={e.id}>
            <button
              className="flex min-h-14 w-full items-center gap-3 py-2.5 text-left disabled:opacity-60"
              aria-label={exerciseName(e)}
              aria-pressed={on}
              disabled={on && locked.includes(e.id)}
              onClick={() => onToggle(e.id, !on)}
            >
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{exerciseName(e)}</span>
                <MuscleDots e={e} />
              </span>
              <span className={`grid size-10 shrink-0 place-items-center rounded-full ${on ? 'bg-accent text-accent-ink' : 'bg-accent-soft text-accent'}`}>
                <Icon name={on ? 'check' : 'plus'} className="size-5" />
              </span>
            </button>
          </li>
          )
        })}
      </ul>
      <div className="flex items-center justify-between gap-3 border-t border-line px-5 pt-3 pb-[max(0.75rem,var(--safe-bottom))]">
        <span className="text-muted" aria-live="polite">
          {total > 0 && t('prog.pickedCount', { count: total })}
        </span>
        <button className="tap rounded-full bg-accent px-6 font-medium text-accent-ink" onClick={onClose}>
          {t('prog.done')}
        </button>
      </div>
    </Dialog>
  )
}
