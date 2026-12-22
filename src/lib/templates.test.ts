import { describe, expect, it } from 'vitest'
import { plannedWeek } from '../store/programs'
import { EXERCISE_BY_ID } from './data'
import { TEMPLATES, fromTemplate } from './templates'

const BIG = ['chest_mid', 'lats', 'quads', 'hamstrings', 'glute_max', 'side_delts', 'triceps', 'abs']

describe('ready-made programs', () => {
  it.each(TEMPLATES.map((t) => [t.id, t] as const))('%s uses known exercises and trains every big muscle', (_, tpl) => {
    const p = fromTemplate(tpl, 'x', (key, n) => `${key} ${n}`)
    expect(p.days).toHaveLength(7)
    expect(p.days.filter((d) => !d.rest)).toHaveLength(tpl.days.length)
    for (const it of p.days.flatMap((d) => d.items)) {
      expect(EXERCISE_BY_ID[it.exId], it.exId).toBeDefined()
      expect(it.repMin).toBeLessThanOrEqual(it.repMax)
    }
    const v = plannedWeek(p, (id) => EXERCISE_BY_ID[id]?.m)
    const low = BIG.filter((m) => (v[m]?.sets ?? 0) < 2)
    if (process.env.SHOW) console.log(tpl.id, BIG.concat('biceps', 'gastrocnemius', 'rear_delts', 'mid_traps').map((m) => `${m} ${(v[m]?.sets ?? 0).toFixed(1)}`).join(', '))
    expect(low).toEqual([])
  })
})
