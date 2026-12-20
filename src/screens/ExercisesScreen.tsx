import { useDeferredValue, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from '../components/Icon'
import { MuscleDots, useExerciseIndex } from '../components/exerciseParts'
import { BASES, EQUIPMENT, EXERCISE_BY_ID, VARIATIONS, WITH_VIDEO } from '../lib/data'
import { exerciseName, type Exercise, type TextBundle } from '../lib/exercises'
import { MUSCLES, MUSCLE_GROUPS, muscleLocal, muscleName } from '../lib/muscles'
import { shortLatin } from '../lib/muscleLatin'
import { search } from '../lib/search'
import { useExerciseText } from '../lib/text'
import { useUi } from '../store/ui'
import ExerciseDetail from './ExerciseDetail'

interface Filters {
  muscle: string
  eq: string
  lv: string
  video: boolean
}

const NO_FILTERS: Filters = { muscle: '', eq: '', lv: '', video: false }

function matchesFilters(e: Exercise, f: Filters) {
  if (f.muscle && !(e.m[f.muscle] >= 4)) return false
  if (f.eq && e.eq !== f.eq) return false
  if (f.lv && String(e.lv) !== f.lv) return false
  if (f.video && !WITH_VIDEO.has(e.id)) return false
  return true
}

function Row({ e, lang, text, sub, nested }: { e: Exercise; lang: string; text: TextBundle | null; sub?: string; nested?: boolean }) {
  const { t } = useTranslation()
  const open = useUi((s) => s.openExercise)
  return (
    <button
      onClick={() => open(e.id)}
      className={`flex min-h-14 w-full flex-col items-start gap-0.5 py-2.5 text-left hover:bg-bg ${nested ? 'pl-5' : ''}`}
    >
      <span className="font-medium">{exerciseName(e, lang, text ?? undefined)}</span>
      {sub && <span className="text-sm text-muted">{sub}</span>}
      <span className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
        <span>{t(`eq.${e.eq}`)}</span>
        <span>{t(`lv.${e.lv}`)}</span>
        {WITH_VIDEO.has(e.id) && (
          <span className="flex items-center gap-1 text-accent">
            <Icon name="play" className="size-4" />
            {t('video.title')}
          </span>
        )}
      </span>
      <MuscleDots e={e} />
    </button>
  )
}

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm text-muted">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`tap select w-full truncate rounded-[var(--radius-s)] border bg-surface-2 pl-3 text-base text-ink ${value ? 'border-accent' : 'border-line'}`}
      >
        {children}
      </select>
    </label>
  )
}

export default function ExercisesScreen() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const { text } = useExerciseText(lang)
  const exerciseId = useUi((s) => s.exerciseId)
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query)
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const index = useExerciseIndex(lang)

  const searching = deferred.trim().length > 0
  const results = useMemo(
    () => (searching ? search(index, deferred).filter((e) => matchesFilters(e, filters)) : []),
    [index, deferred, filters, searching],
  )

  // Browsing: a base is listed when it or any of its variations passes the filters.
  const groups = useMemo(() => {
    if (searching) return []
    return BASES.map((b) => {
      const vars = (VARIATIONS[b.id] ?? []).filter((v) => matchesFilters(v, filters))
      return { base: b, baseOk: matchesFilters(b, filters), vars }
    })
      .filter((g) => g.baseOk || g.vars.length)
      .sort(
        (a, b) =>
          (filters.muscle ? (b.base.m[filters.muscle] ?? 0) - (a.base.m[filters.muscle] ?? 0) : 0) ||
          exerciseName(a.base, lang, text ?? undefined).localeCompare(exerciseName(b.base, lang, text ?? undefined), lang),
      )
  }, [filters, searching, lang, text])

  const total = searching ? results.length : groups.reduce((n, g) => n + (g.baseOk ? 1 : 0) + g.vars.length, 0)
  const active = filters.muscle || filters.eq || filters.lv || filters.video

  if (exerciseId && EXERCISE_BY_ID[exerciseId]) return <ExerciseDetail id={exerciseId} />

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl px-4 pt-8 pb-10 sm:px-6">
        <h1 className="display text-[2.5rem]">{t('ex.title')}</h1>

        <div className="sticky top-0 z-10 -mx-4 mt-4 [@media(max-height:700px)]:static bg-bg px-4 pt-2 pb-3 sm:-mx-6 sm:px-6">
          <label className="sr-only" htmlFor="ex-search">
            {t('ex.searchLabel')}
          </label>
          <input
            id="ex-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('ex.search')}
            autoComplete="off"
            className="tap w-full rounded-full border border-line bg-surface-2 px-5 text-base text-ink placeholder:text-muted"
          />
          <div className="mt-3 flex gap-2">
            <Select label={t('ex.muscle')} value={filters.muscle} onChange={(muscle) => setFilters({ ...filters, muscle })}>
              <option value="">{t('ex.any')}</option>
              {MUSCLE_GROUPS.map((g) => (
                <optgroup key={g} label={t(`groups.${g}`)}>
                  {MUSCLES.filter((m) => m.group === g).map((m) => (
                    <option key={m.id} value={m.id}>
                      {shortLatin(muscleName(m.id))} ({muscleLocal(m.id, lang)})
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
            <Select label={t('ex.equipment')} value={filters.eq} onChange={(eq) => setFilters({ ...filters, eq })}>
              <option value="">{t('ex.any')}</option>
              {EQUIPMENT.map((e) => (
                <option key={e} value={e}>
                  {t(`eq.${e}`)}
                </option>
              ))}
            </Select>
            <Select label={t('ex.level')} value={filters.lv} onChange={(lv) => setFilters({ ...filters, lv })}>
              <option value="">{t('ex.any')}</option>
              {[1, 2, 3].map((l) => (
                <option key={l} value={l}>
                  {t(`lv.${l}`)}
                </option>
              ))}
            </Select>
          </div>
          <button
            className={`tap mt-3 flex items-center gap-2 rounded-full border px-4 ${filters.video ? 'border-accent bg-accent-soft text-accent' : 'border-line text-ink'}`}
            aria-pressed={filters.video}
            onClick={() => setFilters({ ...filters, video: !filters.video })}
          >
            <Icon name="play" className="size-4" />
            {t('video.filter')}
          </button>
          <div className="mt-2 flex min-h-8 items-center justify-between text-sm text-muted">
            <span aria-live="polite">{t('ex.count', { count: total })}</span>
            {active && (
              <button className="tap -my-2 px-2 font-medium text-accent" onClick={() => setFilters(NO_FILTERS)}>
                {t('ex.clear')}
              </button>
            )}
          </div>
        </div>

        {total === 0 && <p className="py-8 text-muted">{t('ex.none')}</p>}

        {searching ? (
          <ul className="divide-y divide-line border-y border-line">
            {results.map((e) => (
              <li key={e.id}>
                <Row
                  e={e}
                  lang={lang}
                  text={text}
                  sub={e.base ? t('ex.variationOf', { name: exerciseName(EXERCISE_BY_ID[e.base], lang, text ?? undefined) }) : undefined}
                />
              </li>
            ))}
          </ul>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {groups.map(({ base, baseOk, vars }) => {
              const open = expanded[base.id] || (!!active && !baseOk)
              return (
                <li key={base.id}>
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <Row e={base} lang={lang} text={text} />
                    </div>
                    {vars.length > 0 && (
                      <button
                        className="tap mt-1.5 flex shrink-0 items-center gap-1 rounded-full px-3 text-sm text-muted hover:bg-bg"
                        aria-expanded={open}
                        onClick={() => setExpanded({ ...expanded, [base.id]: !open })}
                      >
                        {t('ex.variations', { count: vars.length })}
                        <svg viewBox="0 0 24 24" className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden>
                          <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" />
                        </svg>
                      </button>
                    )}
                  </div>
                  {open && (
                    <ul className="mb-2 ml-2 border-l-2 border-line">
                      {vars.map((v) => (
                        <li key={v.id}>
                          <Row e={v} lang={lang} text={text} nested />
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
