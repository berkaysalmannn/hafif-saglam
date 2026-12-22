import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { RIR_DEFAULT, cleanRir, weekStimulus, type Effort } from '../lib/stimulus'
import type { Day } from './programs'

export interface LogSet {
  /** Always kg. null means no added weight, for example a pull-up. */
  kg: number | null
  reps: number | null
  done: boolean
  /** Reps in reserve; missing when it was not recorded. */
  rir?: number | null
}
export interface LogItem {
  uid: string
  exId: string
  repMin: number
  repMax: number
  restSec: number
  /** Target reps in reserve. */
  rir?: number
  sets: LogSet[]
}
export interface Workout {
  id: string
  name: string
  /** Epoch milliseconds. */
  start: number
  end: number | null
  items: LogItem[]
}
export interface Rest {
  until: number
}

export const LOG_VERSION = 1
export const MAX_SETS = 20
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
const blank = (): LogSet => ({ kg: null, reps: null, done: false, rir: null })

interface LogsState {
  active: Workout | null
  rest: Rest | null
  /** Finished workouts, newest first. */
  history: Workout[]
  /** Does nothing while another workout is open, so a running one is never lost. */
  start: (name: string, day?: Day) => void
  addExercise: (exId: string) => void
  removeExercise: (uid: string) => void
  updateSet: (uid: string, index: number, patch: Partial<LogSet>) => void
  toggleSet: (uid: string, index: number) => void
  addSet: (uid: string) => void
  removeSet: (uid: string) => void
  shiftRest: (sec: number) => void
  endRest: () => void
  finish: () => void
  discard: () => void
  remove: (id: string) => void
  replaceHistory: (history: Workout[]) => void
}

/** The sets done the last time this exercise was logged. */
export function lastSets(history: Workout[], exId: string): LogSet[] {
  for (const w of history) {
    const sets = w.items.filter((it) => it.exId === exId).flatMap((it) => it.sets)
    if (sets.length) return sets
  }
  return []
}

/** Every workout that has this exercise, newest first. */
export function sessionsOf(history: Workout[], exId: string): { start: number; sets: LogSet[] }[] {
  return history
    .map((w) => ({ start: w.start, sets: w.items.filter((it) => it.exId === exId).flatMap((it) => it.sets) }))
    .filter((s) => s.sets.length > 0)
}

/** The heaviest set; with equal weight, the one with more reps. */
export function bestSet(sets: LogSet[]): LogSet | undefined {
  return sets.reduce<LogSet | undefined>((a, b) => {
    if (!a) return b
    const kg = (b.kg ?? 0) - (a.kg ?? 0)
    return kg > 0 || (kg === 0 && (b.reps ?? 0) > (a.reps ?? 0)) ? b : a
  }, undefined)
}

/**
 * Suggested values for an empty set. Follows last time's set with the same number,
 * unless the weight was already changed on the set before.
 */
export function hintFor(item: LogItem, index: number, last: LogSet[]): { kg: number | null; reps: number } {
  const same = last[Math.min(index, last.length - 1)] as LogSet | undefined
  const prev = index > 0 ? item.sets[index - 1] : undefined
  const prevLast = index > 0 ? last[Math.min(index - 1, last.length - 1)] : undefined
  const changed = prev && prev.kg !== null && prev.kg !== prevLast?.kg
  return { kg: changed ? prev.kg : (same?.kg ?? null), reps: same?.reps ?? prev?.reps ?? item.repMin }
}

const doneSets = (w: Workout) => w.items.flatMap((it) => it.sets.filter((s) => s.done))
export const countDone = (w: Workout) => doneSets(w).length
export const countOpen = (w: Workout) => w.items.reduce((n, it) => n + it.sets.filter((s) => !s.done).length, 0)
/** Total kg lifted: weight x reps over finished sets. */
export const tonnage = (w: Workout) => doneSets(w).reduce((sum, s) => sum + (s.kg ?? 0) * (s.reps ?? 0), 0)

const WEEK_MS = 7 * 86_400_000
/** What the finished workouts of the last seven days did for each muscle. Two workouts on one date are one day. */
export function loggedWeek(history: Workout[], scores: (exId: string) => Record<string, number> | undefined, now = Date.now()) {
  const days = new Map<string, Effort[]>()
  for (const w of history) {
    if (w.start <= now - WEEK_MS || w.start > now) continue
    const key = new Date(w.start).toDateString()
    const list = days.get(key) ?? []
    for (const it of w.items) for (const s of it.sets) if (s.done) list.push({ exId: it.exId, sets: 1, reps: s.reps ?? 0, rir: s.rir ?? null })
    days.set(key, list)
  }
  return weekStimulus([...days.values()], scores)
}

function mapItem(s: LogsState, itemUid: string, fn: (it: LogItem) => LogItem) {
  return s.active ? { active: { ...s.active, items: s.active.items.map((it) => (it.uid === itemUid ? fn(it) : it)) } } : s
}

export const useLogs = create<LogsState>()(
  persist(
    (set) => ({
      active: null,
      rest: null,
      history: [],
      start: (name, day) =>
        set((s) =>
          s.active
            ? s
            : {
                rest: null,
                active: {
                  id: uid(),
                  name,
                  start: Date.now(),
                  end: null,
                  items: (day?.items ?? []).map((it) => ({
                    uid: uid(),
                    exId: it.exId,
                    repMin: it.repMin,
                    repMax: it.repMax,
                    restSec: it.restSec,
                    rir: it.rir ?? RIR_DEFAULT,
                    sets: Array.from({ length: it.sets }, blank),
                  })),
                },
              },
        ),
      addExercise: (exId) =>
        set((s) =>
          s.active && !s.active.items.some((it) => it.exId === exId)
            ? {
                active: {
                  ...s.active,
                  items: [...s.active.items, { uid: uid(), exId, repMin: 8, repMax: 12, restSec: 90, rir: RIR_DEFAULT, sets: [blank(), blank(), blank()] }],
                },
              }
            : s,
        ),
      removeExercise: (itemUid) =>
        set((s) => (s.active ? { active: { ...s.active, items: s.active.items.filter((it) => it.uid !== itemUid) } } : s)),
      updateSet: (itemUid, index, patch) =>
        set((s) => mapItem(s, itemUid, (it) => ({ ...it, sets: it.sets.map((x, i) => (i === index ? { ...x, ...patch } : x)) }))),
      toggleSet: (itemUid, index) =>
        set((s) => {
          const item = s.active?.items.find((it) => it.uid === itemUid)
          const current = item?.sets[index]
          if (!s.active || !item || !current) return s
          const hint = hintFor(item, index, lastSets(s.history, item.exId))
          const next: LogSet = current.done
            ? { ...current, done: false }
            : { kg: current.kg ?? hint.kg, reps: current.reps ?? hint.reps, done: true, rir: current.rir ?? item.rir ?? RIR_DEFAULT }
          const changed = mapItem(s, itemUid, (it) => ({ ...it, sets: it.sets.map((x, i) => (i === index ? next : x)) })) as { active: Workout }
          // No rest after the very last set.
          const rest = next.done && item.restSec > 0 && countOpen(changed.active) > 0 ? { until: Date.now() + item.restSec * 1000 } : null
          return { ...changed, rest }
        }),
      addSet: (itemUid) => set((s) => mapItem(s, itemUid, (it) => (it.sets.length < MAX_SETS ? { ...it, sets: [...it.sets, blank()] } : it))),
      removeSet: (itemUid) =>
        set((s) => mapItem(s, itemUid, (it) => (it.sets.length > 1 && !it.sets.at(-1)!.done ? { ...it, sets: it.sets.slice(0, -1) } : it))),
      shiftRest: (sec) => set((s) => (s.rest ? { rest: { until: Math.max(Date.now(), s.rest.until + sec * 1000) } } : s)),
      endRest: () => set({ rest: null }),
      finish: () =>
        set((s) => {
          if (!s.active) return s
          const items = s.active.items.map((it) => ({ ...it, sets: it.sets.filter((x) => x.done) })).filter((it) => it.sets.length)
          const closed = { active: null, rest: null }
          return items.length ? { ...closed, history: [{ ...s.active, end: Date.now(), items }, ...s.history] } : closed
        }),
      discard: () => set({ active: null, rest: null }),
      remove: (id) => set((s) => ({ history: s.history.filter((w) => w.id !== id) })),
      replaceHistory: (history) => set({ history }),
    }),
    { name: 'kas-atlasi-logs', version: LOG_VERSION },
  ),
)

/** Reads the workouts of a backup file. null when the file has none, so the current history is kept. */
export function parseWorkouts(json: unknown, knownExercise: (id: string) => boolean): Workout[] | null {
  const list = (json as { workouts?: unknown } | null)?.workouts
  if (!Array.isArray(list)) return null
  const num = (x: unknown, lo: number, hi: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : null)
  const int = (x: unknown, lo: number, hi: number, def: number) => Math.round(num(x, lo, hi) ?? def)
  const out: Workout[] = []
  for (const raw of list) {
    const w = raw as Partial<Workout> | null
    const start = num(w?.start, 0, 8.64e15)
    if (!w || start === null) continue
    const items = (Array.isArray(w.items) ? w.items : [])
      .filter((it) => it && knownExercise(String(it.exId)))
      .map((it) => ({
        uid: uid(),
        exId: String(it.exId),
        repMin: int(it.repMin, 1, 100, 8),
        repMax: int(it.repMax, 1, 100, 12),
        restSec: int(it.restSec, 0, 900, 90),
        rir: cleanRir(it.rir) ?? undefined,
        sets: (Array.isArray(it.sets) ? it.sets : [])
          .filter((x) => x && num(x.reps, 0, 999) !== null)
          .slice(0, MAX_SETS)
          .map((x) => ({ kg: num(x.kg, 0, 9999), reps: int(x.reps, 0, 999, 0), done: true, rir: cleanRir(x.rir) })),
      }))
      .filter((it) => it.sets.length)
    if (items.length) out.push({ id: uid(), name: String(w.name ?? '').slice(0, 80), start, end: Math.max(start, num(w.end, 0, 8.64e15) ?? start), items })
  }
  return out.sort((a, b) => b.start - a.start)
}
