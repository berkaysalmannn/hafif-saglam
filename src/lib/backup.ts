import { EXERCISE_BY_ID } from './data'
import { isNative } from './native'
import { readPdfData, toBase64 } from './pdf'
import { parseWorkouts, type Workout } from '../store/logs'
import { SCHEMA_VERSION, parsePrograms, type Program } from '../store/programs'
import { LANGS, THEMES, UNITS, type Lang, type ThemePref, type WeightUnit } from '../store/settings'

const MAX_BYTES = 50_000_000

export const fileName = (name: string, ext: string) => `${name.replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-+|-+$/g, '') || 'muscledex'}.${ext}`

/** Hands a file to the person. Resolves to false when they closed Android's share sheet without saving it. */
export async function saveFile(name: string, data: string | Uint8Array<ArrayBuffer>, type: string): Promise<boolean> {
  if (isNative) {
    // Android's WebView ignores downloads, so use the share sheet (Drive, Files, mail...).
    const { Directory, Encoding, Filesystem } = await import('@capacitor/filesystem')
    const { Share } = await import('@capacitor/share')
    const { uri } = await Filesystem.writeFile({
      path: name,
      directory: Directory.Cache,
      ...(typeof data === 'string' ? { data, encoding: Encoding.UTF8 } : { data: toBase64(data) }),
    })
    // Share rejects when the person closes the sheet, which is not an error here.
    return Share.share({ files: [uri] }).then(
      () => true,
      () => false,
    )
  }
  const url = URL.createObjectURL(new Blob([data], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return true
}

export interface BackupSettings {
  lang?: Lang
  theme?: ThemePref
  unit?: WeightUnit
}
export interface Backup {
  programs: Program[]
  /** null when the file has no workout history. */
  workouts: Workout[] | null
  settings: BackupSettings
}

/** Saves programs, finished workouts and settings in one file that readBackup() can load again. */
export function saveBackup(programs: Program[], workouts: Workout[], settings: BackupSettings) {
  const now = new Date()
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
  const data = { app: 'kas-atlasi', version: SCHEMA_VERSION, savedAt: now.toISOString(), programs, workouts, settings }
  return saveFile(`muscledex-${day}.json`, JSON.stringify(data, null, 2), 'application/json')
}

function parseSettings(json: unknown): BackupSettings {
  const s = (json as { settings?: Record<string, unknown> } | null)?.settings
  const pick = <T extends string>(list: readonly T[], x: unknown) => list.find((v) => v === x)
  return { lang: pick(LANGS, s?.lang), theme: pick(THEMES, s?.theme), unit: pick(UNITS, s?.unit) }
}

/** Reads a backup, or a program PDF made by this app. Throws when it is neither. */
export async function readBackup(file: File): Promise<Backup> {
  if (file.size > MAX_BYTES) throw new Error('size')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const pdf = new TextDecoder('latin1').decode(bytes.subarray(0, 5)) === '%PDF-'
  const json: unknown = pdf ? readPdfData(bytes) : JSON.parse(new TextDecoder().decode(bytes))
  const known = (id: string) => Object.prototype.hasOwnProperty.call(EXERCISE_BY_ID, id)
  return { programs: parsePrograms(json, known), workouts: parseWorkouts(json, known), settings: parseSettings(json) }
}

/** Opens the file picker and resolves with the chosen file, if any. */
export function pickFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'application/json,.json,application/pdf,.pdf'
    input.onchange = () => resolve(input.files?.[0] ?? null)
    input.oncancel = () => resolve(null)
    input.click()
  })
}
