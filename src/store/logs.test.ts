import { beforeEach, describe, expect, it } from 'vitest'
import { fromKg, parseAmount, toKg } from '../lib/weight'
import { bestSet, countDone, lastSets, loggedWeek, parseWorkouts, tonnage, useLogs } from './logs'

const day = { name: 'Push', rest: false, items: [{ uid: 'a', exId: 'bench_press', sets: 3, repMin: 6, repMax: 10, restSec: 120, note: '' }] }
const logs = () => useLogs.getState()
const item = () => logs().active!.items[0]

beforeEach(() => useLogs.setState({ active: null, rest: null, history: [] }))

describe('workout log', () => {
  it('logs ticked sets only and starts the rest timer', () => {
    logs().start('Push', day)
    logs().updateSet(item().uid, 0, { kg: 60, reps: 8 })
    logs().toggleSet(item().uid, 0)
    expect(logs().rest!.until).toBeGreaterThan(Date.now() + 118_000)
    logs().finish()
    expect(logs().active).toBeNull()
    expect(logs().rest).toBeNull()
    expect(countDone(logs().history[0])).toBe(1)
    expect(tonnage(logs().history[0])).toBe(480)
  })

  it('never replaces a running workout', () => {
    logs().start('Push', day)
    const { id } = logs().active!
    logs().start('Other')
    expect(logs().active!.id).toBe(id)
  })

  it('fills empty sets from last time, or from a weight changed today', () => {
    logs().start('Push', day)
    ;[[60, 10], [65, 8], [70, 6]].forEach(([kg, reps], i) => logs().updateSet(item().uid, i, { kg, reps, done: true }))
    logs().finish()
    logs().start('Push', day)
    logs().toggleSet(item().uid, 0)
    logs().toggleSet(item().uid, 1)
    expect(item().sets.slice(0, 2)).toMatchObject([{ kg: 60, reps: 10 }, { kg: 65, reps: 8 }])
    logs().updateSet(item().uid, 1, { kg: 67.5 })
    logs().toggleSet(item().uid, 2)
    expect(item().sets[2]).toMatchObject({ kg: 67.5, reps: 6, done: true })
    expect(logs().rest).toBeNull() // last set of the workout
  })

  it('saves nothing when no set is ticked', () => {
    logs().start('Push', day)
    logs().finish()
    expect(logs().history).toHaveLength(0)
  })

  it('reads its own backup and drops bad data', () => {
    logs().start('Push', day)
    logs().toggleSet(item().uid, 0)
    logs().finish()
    const good = logs().history[0]
    const bad = { start: 5, items: [{ exId: 'nope', sets: [{ kg: 1, reps: 1 }] }] }
    const parsed = parseWorkouts(JSON.parse(JSON.stringify({ workouts: [bad, null, { start: 'x' }, good] })), (id) => id === 'bench_press')!
    expect(parsed).toHaveLength(1)
    expect(lastSets(parsed, 'bench_press')).toEqual(good.items[0].sets)
    expect(parseWorkouts({ programs: [] }, () => true)).toBeNull()
  })
})

describe('loggedWeek', () => {
  it('counts days by date and leaves out older workouts', () => {
    const now = new Date(2026, 5, 10, 20).getTime()
    const w = (daysAgo: number, h: number) => ({
      id: `${daysAgo}-${h}`,
      name: '',
      start: new Date(2026, 5, 10 - daysAgo, h).getTime(),
      end: null,
      items: [{ uid: 'a', exId: 'x', repMin: 8, repMax: 12, restSec: 90, sets: [{ kg: 1, reps: 8, done: true, rir: 1 }, { kg: 1, reps: 8, done: true }] }],
    })
    const v = loggedWeek([w(0, 18), w(0, 9), w(3, 9), w(8, 9)], () => ({ lats: 10 }), now)
    expect(v.lats.days).toBe(2)
    expect(v.lats.rir).toBe(1)
    expect(v.lats.sets).toBeCloseTo(3 * 1 + 3 * 0.95)
  })
})

describe('bestSet', () => {
  it('prefers weight, then reps', () => {
    const s = (kg: number | null, reps: number) => ({ kg, reps, done: true })
    expect(bestSet([s(60, 10), s(80, 5), s(80, 6), s(null, 20)])).toEqual(s(80, 6))
    expect(bestSet([s(null, 8), s(null, 11)])).toEqual(s(null, 11))
    expect(bestSet([])).toBeUndefined()
  })
})

describe('weights', () => {
  it('keeps pounds exact through kg', () => {
    for (const lb of [2.5, 45, 135, 227.5, 405]) expect(fromKg(toKg(lb, 'lb'), 'lb')).toBe(lb)
  })
  it('accepts comma and dot, rejects text', () => {
    expect([parseAmount('62,5', true), parseAmount('62.5', true), parseAmount('', true)]).toEqual([62.5, 62.5, null])
    expect([parseAmount('abc', true), parseAmount('8.5', false)]).toEqual([undefined, undefined])
  })
})
