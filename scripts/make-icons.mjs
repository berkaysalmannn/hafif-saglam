// Builds the app icons and Android launcher/splash images from the logo (same shapes as src/components/Logo.tsx).
// Run: node scripts/make-icons.mjs
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const BG = '#08090a'
const INK = '#3fc2b3'
const MARK = `<g transform="translate(2 0) skewX(-8)"><rect x="8" y="44" width="22" height="12" rx="3"/><rect x="80" y="44" width="22" height="12" rx="3"/><path d="M36 12H45L55 42 65 12H74V34L59 74H51L36 34Z"/><rect x="14" y="30" width="10" height="40" rx="3"/>
<rect x="27" y="12" width="15" height="76" rx="4"/><rect x="68" y="12" width="15" height="76" rx="4"/><rect x="86" y="30" width="10" height="40" rx="3"/></g>`

/** The mark centred on a square, `part` of its width. */
function icon(size, part, { bg = BG, round = false } = {}) {
  const s = (100 * part) / 100
  const at = 50 - 50 * s
  const back = !bg ? '' : round ? `<circle cx="50" cy="50" r="50" fill="${bg}"/>` : `<rect width="100" height="100" fill="${bg}"/>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}">${back}<g fill="${INK}" transform="translate(${at} ${at}) scale(${s})">${MARK}</g></svg>`
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 })
}

const web = join(root, 'public/icons')
mkdirSync(web, { recursive: true })
await icon(48, 0.86).toFile(join(web, 'favicon-48.png'))
await icon(180, 0.68).toFile(join(web, 'apple-touch-icon.png'))
await icon(192, 0.72).toFile(join(web, 'icon-192.png'))
await icon(512, 0.72).toFile(join(web, 'icon-512.png'))
await icon(512, 0.56).toFile(join(web, 'maskable-512.png'))

const res = join(root, 'android/app/src/main/res')
if (existsSync(res)) {
  for (const [name, k] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
    const dir = join(res, `mipmap-${name}`)
    mkdirSync(dir, { recursive: true })
    await icon(48 * k, 0.72).toFile(join(dir, 'ic_launcher.png'))
    await icon(48 * k, 0.64, { round: true }).toFile(join(dir, 'ic_launcher_round.png'))
    await icon(108 * k, 0.44, { bg: '' }).toFile(join(dir, 'ic_launcher_foreground.png'))
  }
  mkdirSync(join(res, 'drawable-nodpi'), { recursive: true })
  // Android masks the splash icon to a circle two thirds of its size.
  await icon(960, 0.44, { bg: '' }).toFile(join(res, 'drawable-nodpi/splash_icon.png'))
}
console.log('icons written')
