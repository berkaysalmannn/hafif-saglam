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

/** Phase 1 placeholder data. Replaced by src/data/exercises.json in phase 2. */
export const SAMPLE_EXERCISES: Exercise[] = [
  {
    id: 'bench_press', en: 'Bench Press', tr: 'Bench Press', eq: 'barbell', lv: 2,
    m: { chest_mid: 10, chest_lower: 7, chest_upper: 6, front_delts: 6, triceps: 6, serratus: 2, abs: 1 },
  },
  {
    id: 'lat_pulldown_wide', base: 'lat_pulldown', en: 'Wide-Grip Lat Pulldown', tr: 'Geniş Tutuş Lat Pulldown', eq: 'cable', lv: 1,
    m: { lats: 10, teres_major: 7, biceps: 5, brachialis: 5, rear_delts: 4, rhomboids: 4, lower_traps: 3, brachioradialis: 3, forearm_flexors: 2 },
  },
  {
    id: 'back_squat', en: 'Back Squat', tr: 'Back Squat', eq: 'barbell', lv: 2,
    m: { quads: 10, glute_max: 8, adductors: 6, lower_back: 4, hamstrings: 3, deep_core: 3, soleus: 2, abs: 2 },
  },
]

/** Exercises working a muscle, highest score first; base movements win ties. */
export function exercisesFor(muscle: string, list: Exercise[]) {
  return list
    .filter((e) => (e.m[muscle] ?? 0) > 0)
    .sort((a, b) => b.m[muscle] - a.m[muscle] || Number(!!a.base) - Number(!!b.base) || a.en.localeCompare(b.en))
}

export function exerciseName(e: Exercise, lang: string): string {
  const v = (e as unknown as Record<string, unknown>)[lang.split('-')[0]]
  return typeof v === 'string' ? v : e.en
}
