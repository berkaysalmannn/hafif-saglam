import { describe, expect, it } from 'vitest'
import { parsePrograms, usePrograms } from './programs'

describe('exercises on a day', () => {
  it('are added once and can be taken off and brought back', () => {
    const st = usePrograms.getState
    const id = st().create('t')
    const items = () => st().programs.find((p) => p.id === id)!.days[0].items
    st().addItem(id, 0, 'x')
    st().addItem(id, 0, 'x')
    expect(items()).toHaveLength(1)
    st().updateItem(id, 0, items()[0].uid, { note: 'n' })
    const old = items()[0]
    st().removeExercise(id, 0, 'x')
    expect(items()).toHaveLength(0)
    st().addItem(id, 0, 'x', old)
    expect(items()[0].note).toBe('n')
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
