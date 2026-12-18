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

if (errors.length) {
  console.error(errors.slice(0, 40).join('\n'))
  console.error(`\n${errors.length} data error(s)`)
  process.exit(1)
}
console.log(`data ok: ${ids.size} muscles`)
