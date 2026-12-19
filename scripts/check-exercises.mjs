// Exercise data checks, called from check-data.mjs.
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const EQUIPMENT = new Set(['barbell', 'dumbbell', 'cable', 'machine', 'bodyweight', 'kettlebell', 'band', 'smith', 'ez_bar', 'other'])
const MIN_TOTAL = 300
const MIN_PER_MUSCLE = 8
const SMALL_MUSCLES = new Set(['deep_core', 'serratus', 'tibialis', 'neck', 'rotator_cuff'])
const TEXT_LANGS = ['tr', 'en', 'es', 'de', 'fr', 'pt-BR']

export function checkExercises({ root, exFile, muscleIds, errors }) {
  const list = JSON.parse(readFileSync(exFile, 'utf8'))
  const byId = new Map()
  for (const e of list) {
    if (byId.has(e.id)) errors.push(`duplicate exercise id ${e.id}`)
    byId.set(e.id, e)
  }
  const perMuscle = Object.fromEntries([...muscleIds].map((m) => [m, 0]))
  for (const e of list) {
    const where = `exercise ${e.id}`
    if (!/^[a-z0-9_]+$/.test(e.id)) errors.push(`${where}: bad id`)
    if (!e.en || !e.tr) errors.push(`${where}: missing en/tr name`)
    if (!EQUIPMENT.has(e.eq)) errors.push(`${where}: unknown equipment ${e.eq}`)
    if (![1, 2, 3].includes(e.lv)) errors.push(`${where}: level must be 1-3`)
    if (e.base !== undefined) {
      const b = byId.get(e.base)
      if (!b) errors.push(`${where}: unknown base ${e.base}`)
      else if (b.base !== undefined) errors.push(`${where}: base ${e.base} is itself a variation`)
    }
    if (!e.m || !Object.keys(e.m).length) errors.push(`${where}: no muscles`)
    for (const [m, s] of Object.entries(e.m ?? {})) {
      if (!muscleIds.has(m)) errors.push(`${where}: unknown muscle ${m}`)
      else perMuscle[m]++
      if (!Number.isInteger(s) || s < 1 || s > 10) errors.push(`${where}: score ${m}=${s} out of 1-10`)
    }
    if (!Object.values(e.m ?? {}).some((s) => s >= 7)) errors.push(`${where}: no main target (score 7+)`)
    if (e.k && (!Array.isArray(e.k) || e.k.some((k) => typeof k !== 'string'))) errors.push(`${where}: k must be strings`)
  }

  for (const lang of TEXT_LANGS) {
    const f = join(root, 'text', `${lang}.json`)
    if (!existsSync(f)) {
      errors.push(`missing text/${lang}.json`)
      continue
    }
    const text = JSON.parse(readFileSync(f, 'utf8'))
    for (const e of list) {
      const t = text[e.id]
      if (!t) {
        errors.push(`text/${lang}: missing ${e.id}`)
        continue
      }
      if (e.base === undefined) {
        if (!Array.isArray(t.s) || t.s.length < 3 || t.s.length > 5) errors.push(`text/${lang}: ${e.id} needs 3-5 steps`)
        if (!Array.isArray(t.e) || t.e.length < 2) errors.push(`text/${lang}: ${e.id} needs 2 mistakes`)
      } else if (typeof t.d !== 'string' || !t.d) errors.push(`text/${lang}: ${e.id} needs a diff sentence`)
    }
    for (const id of Object.keys(text)) if (!byId.has(id)) errors.push(`text/${lang}: orphan ${id}`)
  }

  const final = process.env.DATA_PARTIAL !== '1'
  if (final && list.length < MIN_TOTAL) errors.push(`only ${list.length} exercises, need ${MIN_TOTAL}`)
  const low = []
  for (const [m, n] of Object.entries(perMuscle)) {
    const need = SMALL_MUSCLES.has(m) ? 5 : MIN_PER_MUSCLE
    if (n < need) low.push(`${m} ${n}/${need}`)
  }
  if (final && low.length) errors.push(`too few exercises for: ${low.join(', ')}`)
  const bases = list.filter((e) => e.base === undefined).length
  console.log(`exercises: ${list.length} (${bases} base, ${list.length - bases} variations)${low.length ? `; below target: ${low.join(', ')}` : ''}`)
}
