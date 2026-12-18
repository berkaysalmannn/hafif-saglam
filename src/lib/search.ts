import type { Exercise } from './exercises'

const FOLD: Record<string, string> = { ı: 'i', ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', đ: 'd', ł: 'l' }

/** Lower-case, strip accents (ş→s, ğ→g, é→e…), fold ı→i, keep letters and digits only. */
export function normalize(s: string): string {
  return s
    .replace(/İ/g, 'i')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[ıßæœøđł]/g, (c) => FOLD[c] ?? c)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function tokens(s: string): string[] {
  return normalize(s).split(' ').filter(Boolean)
}

/** Damerau-free Levenshtein distance with an early exit above `max`. */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let rowMin = i
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      rowMin = Math.min(rowMin, cur[j])
    }
    if (rowMin > max) return max + 1
    prev = cur
  }
  return prev[b.length]
}

export interface SearchDoc {
  ex: Exercise
  /** Tokens of the displayed names (weighted higher). */
  name: string[]
  /** Tokens of aliases, other-language names and target muscles. */
  extra: string[]
  /** Whole normalised names and aliases, for phrase matches. */
  phrases: string[]
}

export function buildIndex(list: Exercise[], names: (e: Exercise) => string[], extras: (e: Exercise) => string[]): SearchDoc[] {
  return list.map((ex) => ({
    ex,
    name: [...new Set(names(ex).flatMap(tokens))],
    extra: [...new Set(extras(ex).flatMap(tokens))],
    phrases: [...names(ex), ...(ex.k ?? [])].map(normalize),
  }))
}

function tokenScore(q: string, words: string[]): number {
  let best = 0
  for (const w of words) {
    if (w === q) return 4
    if (w.startsWith(q)) best = Math.max(best, 3)
    else if (q.length >= 3 && w.includes(q)) best = Math.max(best, 2)
    else if (q.length >= 4) {
      const max = q.length >= 7 ? 2 : 1
      // Compare with the word cut to the query length too, so "puldown" still finds "pulldown".
      const d = Math.min(editDistance(q, w, max), editDistance(q, w.slice(0, q.length), max))
      if (d <= max) best = Math.max(best, 1)
    }
  }
  return best
}

/** Every query word must match a word of the exercise; better and name matches rank first. */
export function search(index: SearchDoc[], query: string): Exercise[] {
  const q = tokens(query)
  if (!q.length) return index.map((d) => d.ex)
  const hits: { ex: Exercise; score: number }[] = []
  for (const doc of index) {
    let score = 0
    let ok = true
    for (const t of q) {
      const inName = tokenScore(t, doc.name)
      const inExtra = tokenScore(t, doc.extra)
      const s = Math.max(inName * 1.5, inExtra)
      if (!s) {
        ok = false
        break
      }
      score += s
    }
    if (!ok) continue
    // A name or alias that contains the whole query (word prefixes allowed) ranks first.
    const phrase = q.join(' ')
    if (doc.phrases.some((p) => p.includes(phrase) || q.every((t) => p.split(' ').some((w) => w.startsWith(t))))) score += 6
    hits.push({ ex: doc.ex, score })
  }
  return hits
    .sort((a, b) => b.score - a.score || Number(!!a.ex.base) - Number(!!b.ex.base) || a.ex.en.length - b.ex.en.length)
    .map((h) => h.ex)
}
