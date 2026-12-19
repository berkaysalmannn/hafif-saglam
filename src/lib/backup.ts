import { EXERCISE_BY_ID } from './data'
import { SCHEMA_VERSION, parsePrograms, type Program } from '../store/programs'

const MAX_BYTES = 5_000_000

/** Saves programs as a JSON file that readPrograms() can load again. */
export function downloadPrograms(programs: Program[], fileName: string) {
  const blob = new Blob([JSON.stringify({ app: 'kas-atlasi', version: SCHEMA_VERSION, programs }, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${fileName.replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-+|-+$/g, '') || 'kas-atlasi'}.json`
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Reads an exported file. Throws when it is not one. */
export async function readPrograms(file: File): Promise<Program[]> {
  if (file.size > MAX_BYTES) throw new Error('size')
  return parsePrograms(JSON.parse(await file.text()), (id) => Object.prototype.hasOwnProperty.call(EXERCISE_BY_ID, id))
}

/** Opens the file picker and resolves with the chosen file, if any. */
export function pickFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'application/json,.json'
    input.onchange = () => resolve(input.files?.[0] ?? null)
    input.oncancel = () => resolve(null)
    input.click()
  })
}
