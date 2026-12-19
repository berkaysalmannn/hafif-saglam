import raw from '../data/muscles.json'
import extra from '../data/muscle-names.json'
import { LATIN } from './muscleLatin'

export type View = 'front' | 'back'
/** Everyday names for the languages muscles.json does not cover. */
const NAMES: Record<string, Record<string, string>> = extra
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

/** Scientific (Latin) name: the main label everywhere. */
export function muscleName(id: string): string {
  return LATIN[id] ?? MUSCLE_BY_ID[id]?.en ?? id
}

/** Everyday name in the given language, falling back to English; shown under the Latin name. */
export function muscleLocal(id: string, lang: string): string {
  const m = MUSCLE_BY_ID[id]
  if (!m) return id
  const key = lang.split('-')[0]
  const local = m[lang] ?? m[key] ?? NAMES[lang]?.[id] ?? NAMES[key]?.[id]
  return typeof local === 'string' ? local : m.en
}
