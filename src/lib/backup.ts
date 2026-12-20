import { EXERCISE_BY_ID } from './data'
import { isNative } from './native'
import { parseWorkouts, type Workout } from '../store/logs'
import { SCHEMA_VERSION, parsePrograms, type Program } from '../store/programs'

const MAX_BYTES = 20_000_000

/** Android's WebView ignores downloads, so hand the file to the share sheet (Drive, Files, mail...). */
async function shareFile(name: string, data: string) {
  const { Directory, Encoding, Filesystem } = await import('@capacitor/filesystem')
  const { Share } = await import('@capacitor/share')
  const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache, encoding: Encoding.UTF8 })
  // Share rejects when the person closes the sheet, which is not an error here.
  await Share.share({ files: [uri] }).catch(() => undefined)
}

/** Saves programs, and workouts for a full backup, as a JSON file that readBackup() can load again. */
export function downloadPrograms(programs: Program[], fileName: string, workouts?: Workout[]) {
  const name = `${fileName.replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-+|-+$/g, '') || 'hafif-saglam'}.json`
  const data = JSON.stringify({ app: 'kas-atlasi', version: SCHEMA_VERSION, programs, workouts }, null, 2)
  if (isNative) {
    void shareFile(name, data)
    return
  }
  const blob = new Blob([data], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export interface Backup {
  programs: Program[]
  /** null when the file has no workout history. */
  workouts: Workout[] | null
}

/** Reads an exported file. Throws when it is not one. */
export async function readBackup(file: File): Promise<Backup> {
  if (file.size > MAX_BYTES) throw new Error('size')
  const json: unknown = JSON.parse(await file.text())
  const known = (id: string) => Object.prototype.hasOwnProperty.call(EXERCISE_BY_ID, id)
  return { programs: parsePrograms(json, known), workouts: parseWorkouts(json, known) }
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
