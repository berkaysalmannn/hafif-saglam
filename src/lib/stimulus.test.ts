import { describe, expect, it } from 'vitest'
import { stimulusLevel, weekStimulus, type Effort } from './stimulus'

const m = () => ({ lats: 9, biceps: 5, forearm: 2 })
const sets = (n: number, rir: number | null = 1, reps = 10): Effort[] => [{ exId: 'x', sets: n, reps, rir }]

describe('weekStimulus', () => {
  it('counts main muscles fully, helpers half and light work not at all', () => {
    const v = weekStimulus([sets(4)], m)
    expect(v.lats).toEqual({ sets: 4, days: 1, rir: 1 })
    expect(v.biceps.sets).toBe(2)
    expect(v.forearm).toBeUndefined()
  })
  it('values sets near failure more', () => {
    const at = [0, 1, 2, 3, 4, 5].map((rir) => weekStimulus([sets(4, rir)], m).lats.sets)
    ;[4, 4, 3.8, 3.4, 2.8, 2].forEach((x, i) => expect(at[i]).toBeCloseTo(x))
  })
  it('gives more for the same sets over two days', () => {
    const one = weekStimulus([sets(16)], m).lats
    const two = weekStimulus([sets(8), sets(8)], m).lats
    expect(one.sets).toBe(13.5)
    expect(two).toMatchObject({ sets: 16, days: 2 })
    expect([stimulusLevel(one), stimulusLevel(two)]).toEqual(['mid', 'high'])
  })
  it('keeps an unrecorded RIR out of the average', () => {
    expect(weekStimulus([[...sets(2, null), ...sets(2, 0)]], m).lats.rir).toBe(0)
    expect(weekStimulus([sets(2, null)], m).lats.rir).toBeNull()
  })
})
