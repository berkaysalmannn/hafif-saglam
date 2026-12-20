import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import LevelBar from '../components/LevelBar'
import Legend from '../components/Legend'
import BodyAtlas from '../components/BodyAtlas'
import ExerciseVideo from '../components/ExerciseVideo'
import { EXERCISE_BY_ID, VARIATIONS, WITH_VIDEO, musclesOf } from '../lib/data'
import { exerciseName, localName, type Exercise } from '../lib/exercises'
import { muscleColor } from '../lib/muscleColor'
import { muscleLocal, muscleName } from '../lib/muscles'
import { shortLatin } from '../lib/muscleLatin'
import { useExerciseText } from '../lib/text'
import AddToProgram from '../program/AddToProgram'
import { useUi } from '../store/ui'
import { useSettings } from '../store/settings'
import ExerciseRecords from '../workout/ExerciseRecords'

export default function ExerciseDetail({ id }: { id: string }) {
  const { t, i18n } = useTranslation()
  const theme = useSettings((s) => s.theme)
  const lang = i18n.language
  const { text, fallback } = useExerciseText(lang)
  const open = useUi((s) => s.openExercise)
  const heading = useRef<HTMLHeadingElement>(null)
  const ex = EXERCISE_BY_ID[id]
  const base: Exercise = ex.base ? EXERCISE_BY_ID[ex.base] : ex
  const siblings = (VARIATIONS[base.id] ?? []).filter((v) => v.id !== ex.id)
  const tx = (eid: string) => text?.[eid] ?? fallback?.[eid]
  const own = tx(ex.id)
  const steps = tx(base.id)
  const name = (e: Exercise) => exerciseName(e, lang, text ?? undefined)

  useEffect(() => {
    heading.current?.focus()
    heading.current?.closest('.overflow-y-auto')?.scrollTo({ top: 0 })
  }, [id])

  return (
    <div className="h-full overflow-y-auto">
      <article className="mx-auto max-w-3xl px-4 pt-4 pb-12 sm:px-6">
        <button className="tap -ml-3 flex items-center gap-1 rounded-full px-3 text-accent" onClick={() => open(null)}>
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
            <path d="m15 6-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
          {t('ex.back')}
        </button>

        <header className="mt-2">
          {ex.base && (
            <button className="text-sm text-muted underline-offset-2 hover:underline" onClick={() => open(base.id)}>
              {t('ex.variationOf', { name: name(base) })}
            </button>
          )}
          <h1 ref={heading} tabIndex={-1} className="display text-[2.4rem] outline-none sm:text-[3rem]">
            {name(ex)}
          </h1>
          {localName(ex, lang, text ?? undefined) && <p className="text-muted">{localName(ex, lang, text ?? undefined)}</p>}
          <p className="mt-2 flex gap-4 text-muted">
            <span>{t(`eq.${ex.eq}`)}</span>
            <span>{t(`lv.${ex.lv}`)}</span>
          </p>
          <div className="mt-4">
            <AddToProgram key={ex.id} exId={ex.id} />
          </div>
        </header>

        {WITH_VIDEO.has(ex.id) && <ExerciseVideo key={ex.id} id={ex.id} name={name(ex)} />}

        <section className="mt-8 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" aria-labelledby="worked">
          <div>
            <div className="grid grid-cols-2 gap-2 rounded-[var(--radius-m)] bg-bg p-3">
              {(['front', 'back'] as const).map((v) => (
                <figure key={v}>
                  <BodyAtlas view={v} size="sm" scores={ex.m} theme={theme} label={t(`map.${v}`)} />
                  <figcaption className="mt-1 text-center text-sm text-muted">{t(`map.${v}`)}</figcaption>
                </figure>
              ))}
            </div>
            <Legend className="mt-3" />
          </div>
          <div>
            <h2 id="worked" className="mb-2 text-lg font-semibold">
              {t('ex.musclesWorked')}
            </h2>
            <ul className="divide-y divide-line">
              {musclesOf(ex).map(([m, s]) => (
                <li key={m} className="flex min-h-11 items-center gap-3">
                  <span className="size-3 shrink-0 rounded-full" style={{ background: muscleColor(s) }} aria-hidden />
                  <span className="flex min-w-0 flex-1 flex-col py-1 leading-tight">
                    <span>{shortLatin(muscleName(m))}</span>
                    <span className="text-sm text-muted">{muscleLocal(m, lang)}</span>
                  </span>
                  <LevelBar score={s} />
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-muted">{t('panel.estimate')}</p>
          </div>
        </section>

        <ExerciseRecords id={ex.id} />

        {ex.base && own?.d && (
          <section className="mt-8">
            <h2 className="mb-1 text-lg font-semibold">{t('ex.difference')}</h2>
            <p className="max-w-[65ch]">{own.d}</p>
          </section>
        )}

        {steps?.s && (
          <section className="mt-8">
            <h2 className="mb-2 text-lg font-semibold">{ex.base ? t('ex.baseSteps') : t('ex.steps')}</h2>
            <ol className="max-w-[65ch] space-y-2">
              {steps.s.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-semibold text-accent">
                    {i + 1}
                  </span>
                  <span className="pt-0.5">{s}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {steps?.e && (
          <section className="mt-8">
            <h2 className="mb-2 text-lg font-semibold">{t('ex.mistakes')}</h2>
            <ul className="max-w-[65ch] list-disc space-y-1 pl-5">
              {steps.e.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </section>
        )}

        {(siblings.length > 0 || ex.base) && (
          <section className="mt-8">
            <h2 className="mb-2 text-lg font-semibold">{t('ex.variationsTitle')}</h2>
            <ul className="divide-y divide-line border-y border-line">
              {ex.base && (
                <li>
                  <button className="flex min-h-12 w-full flex-col items-start py-2.5 text-left hover:bg-bg" onClick={() => open(base.id)}>
                    <span className="font-medium">{name(base)}</span>
                    <span className="text-sm text-muted">{t('ex.main')}</span>
                  </button>
                </li>
              )}
              {siblings.map((v) => (
                <li key={v.id}>
                  <button className="flex min-h-12 w-full flex-col items-start py-2.5 text-left hover:bg-bg" onClick={() => open(v.id)}>
                    <span className="font-medium">{name(v)}</span>
                    {tx(v.id)?.d && <span className="max-w-[65ch] text-sm text-muted">{tx(v.id)!.d}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </div>
  )
}
