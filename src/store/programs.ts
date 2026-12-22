import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { RIR_DEFAULT, cleanRir, weekStimulus } from '../lib/stimulus'

export interface Item {
  uid: string
  exId: string
  sets: number
  repMin: number
  repMax: number
  restSec: number
  note: string
  /** Target reps in reserve. Missing in programs made before 1.8. */
  rir?: number
}
export interface Day {
  name: string
  rest: boolean
  items: Item[]
}
export interface Program {
  id: string
  name: string
  days: Day[]
}

export const SCHEMA_VERSION = 1
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
const emptyWeek = (): Day[] => Array.from({ length: 7 }, () => ({ name: '', rest: false, items: [] }))

export function newProgram(name: string): Program {
  return { id: uid(), name, days: emptyWeek() }
}

interface ProgramsState {
  version: number
  programs: Program[]
  activeId: string | null
  create: (name: string) => string
  duplicate: (id: string, name: string) => string
  remove: (id: string) => void
  rename: (id: string, name: string) => void
  setActive: (id: string) => void
  updateDay: (id: string, day: number, patch: Partial<Omit<Day, 'items'>>) => void
  /** An exercise is on a day once. `item` brings back one that was just taken off. */
  addItem: (id: string, day: number, exId: string, item?: Item) => void
  /** Takes every entry of the exercise off the day. */
  removeExercise: (id: string, day: number, exId: string) => void
  updateItem: (id: string, day: number, uid: string, patch: Partial<Item>) => void
  removeItem: (id: string, day: number, uid: string) => void
  moveItem: (id: string, day: number, from: number, to: number) => void
  replaceAll: (programs: Program[]) => void
  /** Adds imported programs next to the existing ones and opens the first. */
  addAll: (programs: Program[]) => void
}

function mapProgram(s: ProgramsState, id: string, fn: (p: Program) => Program) {
  return { programs: s.programs.map((p) => (p.id === id ? fn(p) : p)) }
}
function mapDay(p: Program, day: number, fn: (d: Day) => Day): Program {
  return { ...p, days: p.days.map((d, i) => (i === day ? fn(d) : d)) }
}

export const usePrograms = create<ProgramsState>()(
  persist(
    (set) => ({
      version: SCHEMA_VERSION,
      programs: [],
      activeId: null,
      create: (name) => {
        const p = newProgram(name)
        set((s) => ({ programs: [...s.programs, p], activeId: p.id }))
        return p.id
      },
      duplicate: (id, name) => {
        const copy = { id: uid(), name, days: [] as Day[] }
        set((s) => {
          const src = s.programs.find((p) => p.id === id)
          if (!src) return s
          copy.days = src.days.map((d) => ({ ...d, items: d.items.map((it) => ({ ...it, uid: uid() })) }))
          return { programs: [...s.programs, copy], activeId: copy.id }
        })
        return copy.id
      },
      remove: (id) =>
        set((s) => {
          const programs = s.programs.filter((p) => p.id !== id)
          return { programs, activeId: s.activeId === id ? (programs[0]?.id ?? null) : s.activeId }
        }),
      rename: (id, name) => set((s) => mapProgram(s, id, (p) => ({ ...p, name }))),
      setActive: (activeId) => set({ activeId }),
      updateDay: (id, day, patch) => set((s) => mapProgram(s, id, (p) => mapDay(p, day, (d) => ({ ...d, ...patch })))),
      addItem: (id, day, exId, item) =>
        set((s) =>
          mapProgram(s, id, (p) =>
            mapDay(p, day, (d) => ({
              ...d,
              rest: false,
              items: d.items.some((it) => it.exId === exId)
                ? d.items
                : [...d.items, item ?? { uid: uid(), exId, sets: 3, repMin: 8, repMax: 12, restSec: 90, note: '', rir: RIR_DEFAULT }],
            })),
          ),
        ),
      removeExercise: (id, day, exId) =>
        set((s) => mapProgram(s, id, (p) => mapDay(p, day, (d) => ({ ...d, items: d.items.filter((it) => it.exId !== exId) })))),
      updateItem: (id, day, itemUid, patch) =>
        set((s) =>
          mapProgram(s, id, (p) =>
            mapDay(p, day, (d) => ({ ...d, items: d.items.map((it) => (it.uid === itemUid ? { ...it, ...patch } : it)) })),
          ),
        ),
      removeItem: (id, day, itemUid) =>
        set((s) => mapProgram(s, id, (p) => mapDay(p, day, (d) => ({ ...d, items: d.items.filter((it) => it.uid !== itemUid) })))),
      moveItem: (id, day, from, to) =>
        set((s) =>
          mapProgram(s, id, (p) =>
            mapDay(p, day, (d) => {
              const items = [...d.items]
              const [it] = items.splice(from, 1)
              items.splice(Math.max(0, Math.min(items.length, to)), 0, it)
              return { ...d, items }
            }),
          ),
        ),
      addAll: (added) => set((s) => ({ programs: [...s.programs, ...added], activeId: added[0]?.id ?? s.activeId })),
      replaceAll: (programs) => set({ programs, activeId: programs[0]?.id ?? null }),
    }),
    { name: 'kas-atlasi-programs', version: SCHEMA_VERSION },
  ),
)

/** What the planned week does for each muscle, with the middle of each rep range. */
export function plannedWeek(p: Program, scores: (exId: string) => Record<string, number> | undefined) {
  return weekStimulus(
    p.days
      .filter((d) => !d.rest)
      .map((d) => d.items.map((it) => ({ exId: it.exId, sets: it.sets, reps: (it.repMin + it.repMax) / 2, rir: it.rir ?? RIR_DEFAULT }))),
    scores,
  )
}

/** Validates and normalises imported programs. Throws on bad input. */
export function parsePrograms(json: unknown, knownExercise: (id: string) => boolean): Program[] {
  const data = json as { version?: number; programs?: unknown }
  if (!data || typeof data !== 'object' || !Array.isArray(data.programs)) throw new Error('format')
  if (typeof data.version !== 'number' || data.version > SCHEMA_VERSION) throw new Error('version')
  const num = (x: unknown, lo: number, hi: number, def: number) =>
    typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.round(x))) : def
  return data.programs.map((raw) => {
    const p = raw as Partial<Program>
    const days = Array.isArray(p.days) ? p.days.slice(0, 7) : []
    while (days.length < 7) days.push({ name: '', rest: false, items: [] })
    return {
      id: uid(),
      name: String(p.name ?? '').slice(0, 80),
      days: days.map((d) => ({
        name: String(d?.name ?? '').slice(0, 60),
        rest: !!d?.rest,
        items: (Array.isArray(d?.items) ? d.items : [])
          .filter((it) => it && knownExercise(String(it.exId)))
          .map((it) => ({
            uid: uid(),
            exId: String(it.exId),
            sets: num(it.sets, 1, 20, 3),
            repMin: num(it.repMin, 1, 100, 8),
            repMax: Math.max(num(it.repMin, 1, 100, 8), num(it.repMax, 1, 100, 12)),
            restSec: num(it.restSec, 0, 900, 90),
            note: String(it.note ?? '').slice(0, 200),
            rir: cleanRir(it.rir) ?? RIR_DEFAULT,
          })),
      })),
    }
  })
}
