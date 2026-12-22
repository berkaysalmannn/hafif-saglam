import { describe, expect, it } from 'vitest'
import { buildPdf, readPdfData } from './pdf'

describe('pdf', () => {
  const data = { name: 'Göğüs ve sırt 💪', n: [1, 2] }
  const file = buildPdf([new Uint8Array([1, 2, 3]), new Uint8Array([4])], { w: 10, h: 10 }, data)
  it('gives its data back', () => expect(readPdfData(file)).toEqual(data))
  it('points the xref table at every object', () => {
    const s = new TextDecoder('latin1').decode(file)
    const table = s.slice(s.lastIndexOf('xref\n0'))
    const offsets = [...table.matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]))
    expect(offsets).toHaveLength(8)
    offsets.forEach((o, i) => expect(s.slice(o).startsWith(`${i + 1} 0 obj`)).toBe(true))
    expect(s.slice(Number(/startxref\n(\d+)/.exec(s)![1])).startsWith('xref')).toBe(true)
  })
  it('refuses other files', () => expect(() => readPdfData(new TextEncoder().encode('%PDF-1.4\n'))).toThrow())
})
