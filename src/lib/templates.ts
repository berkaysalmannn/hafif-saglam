import raw from '../data/templates.json'
import type { Program } from '../store/programs'

type Entry = [exId: string, sets: number, repMin: number, repMax: number, restSec: number]
export interface Template {
  id: string
  lv: number
  /** d: 0 = Monday, n: key in tpl.day, k: which one of that kind. */
  days: { d: number; n: string; k: number; x: Entry[] }[]
}
export const TEMPLATES = raw as unknown as Template[]

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

/** An ordinary program made from a template; the user can change everything in it. */
export function fromTemplate(tpl: Template, name: string, dayName: (key: string, n: number) => string): Program {
  return {
    id: uid(),
    name,
    days: Array.from({ length: 7 }, (_, i) => {
      const day = tpl.days.find((x) => x.d === i)
      if (!day) return { name: '', rest: true, items: [] }
      return {
        name: dayName(day.n, day.k),
        rest: false,
        items: day.x.map(([exId, sets, repMin, repMax, restSec]) => ({ uid: uid(), exId, sets, repMin, repMax, restSec, note: '' })),
      }
    }),
  }
}

