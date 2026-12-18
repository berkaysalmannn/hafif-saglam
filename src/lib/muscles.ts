import raw from '../data/muscles.json'

export type View = 'front' | 'back'
export interface Muscle {
  id: string
  group: string
  tr: string
  en: string
  views: View[]
  deep?: boolean
  [lang: string]: unknown
}

export const MUSCLES = raw as Muscle[]
export const MUSCLE_BY_ID: Record<string, Muscle> = Object.fromEntries(MUSCLES.map((m) => [m.id, m]))
export const MUSCLE_IDS = new Set(MUSCLES.map((m) => m.id))
export const DEEP_MUSCLES = MUSCLES.filter((m) => m.deep)
export const MUSCLE_GROUPS = [...new Set(MUSCLES.map((m) => m.group))]

/** Muscle name in the given language, falling back to English. */
export function muscleName(id: string, lang: string): string {
  const m = MUSCLE_BY_ID[id]
  if (!m) return id
  const key = lang.split('-')[0]
  const local = m[lang] ?? m[key]
  return typeof local === 'string' ? local : m.en
}
