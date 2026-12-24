// Validates muscles.json and (from phase 2) exercises.json plus text files.
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data')
const errors = []
const muscles = JSON.parse(readFileSync(join(root, 'muscles.json'), 'utf8'))
const ids = new Set()
for (const m of muscles) {
  if (ids.has(m.id)) errors.push(`duplicate muscle ${m.id}`)
  ids.add(m.id)
  if (!m.tr || !m.en) errors.push(`muscle ${m.id} missing name`)
}
if (ids.size !== 34) errors.push(`expected 34 muscles, found ${ids.size}`)

const exFile = join(root, 'exercises.json')
if (existsSync(exFile)) {
  const { checkExercises } = await import('./check-exercises.mjs')
  checkExercises({ root, exFile, muscleIds: ids, errors, readdirSync })
} else {
  console.log('exercises.json not present yet (phase 2)')
}

// Every listed video needs its moving and still picture, and a known exercise
const exerciseIds = new Set(JSON.parse(readFileSync(join(root, 'exercises.json'), 'utf8')).map((e) => e.id))
for (const id of JSON.parse(readFileSync(join(root, 'videos.json'), 'utf8'))) {
  if (!exerciseIds.has(id)) errors.push(`videos: unknown exercise ${id}`)
  for (const end of ['.avif', '-still.webp']) if (!existsSync(join(root, '..', '..', 'public', 'videos', `${id}${end}`))) errors.push(`videos: missing ${id}${end}.webp`)
}

// Every interface language needs the same keys and placeholders as English.
const localeDir = join(root, '..', 'i18n', 'locales')
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, `${p}${k}.`) : [[p + k, v]]))
const slots = (s) => (s.match(/{{\w+}}/g) ?? []).sort().join()
const readLocale = (l) => new Map(flat(JSON.parse(readFileSync(join(localeDir, `${l}.json`), 'utf8'))))
const base = readLocale('en')
const names = JSON.parse(readFileSync(join(root, 'muscle-names.json'), 'utf8'))
for (const lang of ['tr', 'es', 'de', 'fr', 'pt-BR']) {
  const loc = readLocale(lang)
  for (const [k, v] of base) {
    if (!loc.get(k)) errors.push(`locale ${lang}: missing ${k}`)
    else if (slots(loc.get(k)) !== slots(v)) errors.push(`locale ${lang}: placeholders differ in ${k}`)
  }
  for (const k of loc.keys()) if (!base.has(k)) errors.push(`locale ${lang}: unknown key ${k}`)
  if (lang !== 'tr') for (const id of ids) if (!names[lang]?.[id]) errors.push(`muscle-names ${lang}: missing ${id}`)
}

if (errors.length) {
  console.error(errors.slice(0, 40).join('\n'))
  console.error(`\n${errors.length} data error(s)`)
  process.exit(1)
}
console.log(`data ok: ${ids.size} muscles`)
