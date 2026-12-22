/**
 * Weekly effective sets per muscle, counted the way current training research counts them:
 * - a set counts 1 for a main muscle and 0.5 for a helping one ("fractional sets", Pelland et al.)
 * - sets nearer to failure build more muscle (Robinson et al. 2024)
 * - beyond about 11 sets for a muscle in one day, more sets add little (Remmert et al.)
 * - the same work grows more over two days a week than over one (Schoenfeld et al. 2016)
 * The exact weights below are our own reading of those trends, not measured constants.
 */
import type { Level } from './muscleColor'

/** Reps in reserve. The highest value means "that many or more". */
export const RIR_MAX = 5
export const RIR_DEFAULT = 2
export const rirText = (rir: number) => (rir >= RIR_MAX ? `${RIR_MAX}+` : `${rir}`)
export const cleanRir = (x: unknown): number | null =>
  typeof x === 'number' && Number.isFinite(x) ? Math.min(RIR_MAX, Math.max(0, Math.round(x))) : null

const RIR_WEIGHT = [1, 1, 0.95, 0.85, 0.7, 0.5]
const DAY_LIMIT = 11
const OVER_LIMIT = 0.5
export const GOAL_SETS = 10
export const GOAL_DAYS = 2

export interface Effort {
  exId: string
  sets: number
  reps: number
  /** null when it was not recorded; counted as the default. */
  rir: number | null
}
export interface Stimulus {
  /** Effective sets in the week. */
  sets: number
  /** Different days the muscle was trained on. */
  days: number
  /** Average of the recorded RIR values, null when there are none. */
  rir: number | null
}

const share = (score: number) => (score >= 7 ? 1 : score >= 4 ? 0.5 : 0)
/** Very heavy triples and very long sets do less per set than 6-30 reps. */
const repWeight = (reps: number) => (reps < 6 ? Math.max(0, reps) / 6 : reps > 30 ? 0.5 : 1)

/** One list of efforts per training day. */
export function weekStimulus(days: Effort[][], scores: (exId: string) => Record<string, number> | undefined): Record<string, Stimulus> {
  const week: Record<string, Stimulus & { rirSum: number; rirSets: number }> = {}
  for (const day of days) {
    const today: Record<string, number> = {}
    for (const e of day) {
      const weight = e.sets * RIR_WEIGHT[e.rir ?? RIR_DEFAULT] * repWeight(e.reps)
      for (const [muscle, score] of Object.entries(scores(e.exId) ?? {})) {
        const part = share(score)
        if (!part || weight <= 0) continue
        const w = (week[muscle] ??= { sets: 0, days: 0, rir: null, rirSum: 0, rirSets: 0 })
        today[muscle] = (today[muscle] ?? 0) + weight * part
        if (e.rir !== null) {
          w.rirSum += e.rir * e.sets * part
          w.rirSets += e.sets * part
        }
      }
    }
    for (const [muscle, sets] of Object.entries(today)) {
      week[muscle].sets += Math.min(sets, DAY_LIMIT) + Math.max(0, sets - DAY_LIMIT) * OVER_LIMIT
      week[muscle].days++
    }
  }
  return Object.fromEntries(
    Object.entries(week).map(([m, w]) => [m, { sets: w.sets, days: w.days, rir: w.rirSets ? w.rirSum / w.rirSets : null }]),
  )
}

/** Red needs both enough effective sets and a second training day. */
export function stimulusLevel(s: Stimulus | undefined): Level {
  if (!s || s.sets <= 0) return 'none'
  // Judged as shown, with one decimal, so "10 sets" is never coloured as less.
  const sets = Math.round(s.sets * 10) / 10
  if (sets >= GOAL_SETS && s.days >= GOAL_DAYS) return 'high'
  return sets >= GOAL_SETS / 2 ? 'mid' : 'low'
}
