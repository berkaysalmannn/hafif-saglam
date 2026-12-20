import raw from '../data/exercises.json'
import videos from '../data/videos.json'
import type { Exercise } from './exercises'

export const EXERCISES = raw as unknown as Exercise[]
export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((e) => [e.id, e]))
export const BASES = EXERCISES.filter((e) => !e.base)
export const VARIATIONS: Record<string, Exercise[]> = {}
for (const e of EXERCISES) if (e.base) (VARIATIONS[e.base] ??= []).push(e)
export const EQUIPMENT = [...new Set(EXERCISES.map((e) => e.eq))].sort()

/** Exercises with a checked form video in public/videos (added with scripts/make-video.mjs). */
export const WITH_VIDEO = new Set<string>(videos)

/** Muscles of an exercise, strongest first. */
export function musclesOf(e: Exercise): [string, number][] {
  return Object.entries(e.m).sort((a, b) => b[1] - a[1])
}
