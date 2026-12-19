import { EXERCISE_BY_ID } from './data'
import { isNative } from './native'
import { SCHEMA_VERSION, parsePrograms, type Program } from '../store/programs'

const MAX_BYTES = 5_000_000

/** Android's WebView ignores downloads, so hand the file to the share sheet (Drive, Files, mail...). */
async function shareFile(name: string, data: string) {
  const { Directory, Encoding, Filesystem } = await import('@capacitor/filesystem')
  const { Share } = await import('@capacitor/share')
  const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache, encoding: Encoding.UTF8 })
  // Share rejects when the person closes the sheet, which is not an error here.
  await Share.share({ files: [uri] }).catch(() => undefined)
}

/** Saves programs as a JSON file that readPrograms() can load again. */
export function downloadPrograms(programs: Program[], fileName: string) {
  const name = `${fileName.replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-+|-+$/g, '') || 'kas-atlasi'}.json`
  const data = JSON.stringify({ app: 'kas-atlasi', version: SCHEMA_VERSION, programs }, null, 2)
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
