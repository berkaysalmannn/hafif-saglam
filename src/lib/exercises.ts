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

/** Exercises keep their original gym (English) name in every language. */
export function exerciseName(e: Exercise, _lang?: string, _text?: TextBundle): string {
  return e.en
}

/** A descriptive local name, shown as a subtitle when it differs from the gym name. */
export function localName(e: Exercise, lang: string, text?: TextBundle): string | null {
  const key = lang.split('-')[0]
  const n = key === 'tr' ? e.tr : key === 'en' ? null : (text?.[e.id]?.n ?? null)
  return n && n !== e.en ? n : null
}
