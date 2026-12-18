import { describe, expect, it } from 'vitest'
import { newProgram, parsePrograms, weeklyVolume } from './programs'

describe('weeklyVolume', () => {
  it('sums sets x score / 10 and skips rest days', () => {
    const p = newProgram('t')
    p.days[0].items.push({ uid: 'a', exId: 'x', sets: 4, repMin: 8, repMax: 12, restSec: 90, note: '' })
    p.days[1] = { name: '', rest: true, items: [{ uid: 'b', exId: 'x', sets: 10, repMin: 8, repMax: 12, restSec: 90, note: '' }] }
    const v = weeklyVolume(p, () => ({ lats: 10, biceps: 5 }))
    expect(v).toEqual({ lats: 4, biceps: 2 })
  })
})

describe('parsePrograms', () => {
  it('drops unknown exercises and clamps numbers', () => {
    const out = parsePrograms(
      { version: 1, programs: [{ name: 'A', days: [{ name: 'Push', items: [{ exId: 'ok', sets: 99 }, { exId: 'nope' }] }] }] },
      (id) => id === 'ok',
    )
    expect(out[0].days).toHaveLength(7)
    expect(out[0].days[0].items).toHaveLength(1)
    expect(out[0].days[0].items[0].sets).toBe(20)
  })
  it('rejects other files', () => {
    expect(() => parsePrograms({ hello: 1 }, () => true)).toThrow()
  })
})
