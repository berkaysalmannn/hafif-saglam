export interface Exercise {
  id: string
  base?: string
  en: string
  tr: string
  eq: string
  lv: 1 | 2 | 3
  m: Record<string, number>
  k?: string[]
}

/** Exercises working a muscle, highest score first; base movements win ties. */
export function exercisesFor(muscle: string, list: Exercise[]) {
  return list
    .filter((e) => (e.m[muscle] ?? 0) > 0)
    .sort((a, b) => b.m[muscle] - a.m[muscle] || Number(!!a.base) - Number(!!b.base) || a.en.localeCompare(b.en))
}

export interface ExerciseText {
  /** Name in this language, when it differs from the English gym name. */
  n?: string
  s?: string[]
  e?: string[]
  d?: string
}
export type TextBundle = Record<string, ExerciseText>

export function exerciseName(e: Exercise, lang: string, text?: TextBundle): string {
  const key = lang.split('-')[0]
  if (key === 'en') return e.en
  if (key === 'tr') return e.tr
  return text?.[e.id]?.n ?? e.en
}
