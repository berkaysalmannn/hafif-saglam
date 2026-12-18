import { describe, expect, it } from 'vitest'
import { EXERCISES } from './data'
import { buildIndex, normalize, search } from './search'

const index = buildIndex(
  EXERCISES,
  (e) => [e.tr, e.en],
  (e) => e.k ?? [],
)
const top = (q: string, n = 3) => search(index, q).slice(0, n).map((e) => e.id)

describe('normalize', () => {
  it('folds Turkish and accented letters', () => {
    expect(normalize('İNCLİNE Göğüs Şınav')).toBe('incline gogus sinav')
    expect(normalize('Élévation latérale')).toBe('elevation laterale')
    expect(normalize('Kreuzheben – Fuß')).toBe('kreuzheben fuss')
  })
})

describe('search', () => {
  it('finds the supinated pulldown in English and Turkish', () => {
    expect(top('supinated pulldown', 1)).toEqual(['lat_pulldown_supinated'])
    expect(top('ters tutuş kanat', 1)).toEqual(['lat_pulldown_supinated'])
    expect(top('ters tutus kanat', 1)).toEqual(['lat_pulldown_supinated'])
  })

  it('tolerates small typos', () => {
    expect(top('lat puldown')).toContain('lat_pulldown')
    expect(top('bensh press')).toContain('bench_press')
  })

  it('finds variations directly', () => {
    expect(top('close grip pulldown', 1)).toEqual(['lat_pulldown_close'])
    expect(top('elmas şınav', 1)).toEqual(['push_up_diamond'])
  })

  it('returns nothing for nonsense', () => {
    expect(search(index, 'qqqzzz')).toEqual([])
  })
})
