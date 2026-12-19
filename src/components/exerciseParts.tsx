import { useMemo } from 'react'
import { EXERCISES, musclesOf } from '../lib/data'
import type { Exercise } from '../lib/exercises'
import { muscleColor } from '../lib/muscleColor'
import { muscleLocal, muscleName } from '../lib/muscles'
import { shortLatin } from '../lib/muscleLatin'
import { buildIndex } from '../lib/search'
import { useExerciseText } from '../lib/text'

/** The three muscles an exercise works most, with their level colour. Heads of one muscle share a name, so only the top one shows. */
export function MuscleDots({ e }: { e: Exercise }) {
  const top = new Map<string, number>()
  for (const [m, s] of musclesOf(e)) {
    const name = shortLatin(muscleName(m))
    if (!top.has(name)) top.set(name, s)
  }
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-muted">
      {[...top].slice(0, 3).map(([name, s]) => (
        <span key={name} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full" style={{ background: muscleColor(s) }} aria-hidden />
          {name}
        </span>
      ))}
    </span>
  )
}

/** Search index over names, nicknames and main muscles in the current language. */
export function useExerciseIndex(lang: string) {
  const { text } = useExerciseText(lang)
  return useMemo(
    () =>
      buildIndex(
        EXERCISES,
        (e) => [e.en, e.tr, text?.[e.id]?.n ?? ''],
        (e) => [
          ...(e.k ?? []),
          ...musclesOf(e)
            .filter(([, s]) => s >= 7)
            .flatMap(([m]) => [muscleName(m), muscleLocal(m, lang), muscleLocal(m, 'en')]),
        ],
      ),
    [lang, text],
  )
}
