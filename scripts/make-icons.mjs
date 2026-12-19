// Builds the app icons and Android launcher/splash images from the front body plate.
// Run: node scripts/make-icons.mjs
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const BG = '#08090a'
const muscles = JSON.parse(readFileSync(join(root, 'src/data/muscles.json'), 'utf8')).map((m) => m.id)
const index = (id) => muscles.indexOf(id) + 1
const RED = new Set(['chest_upper', 'chest_mid', 'chest_lower'].map(index))

// The torso, with the chest lit up the way the app does it (see tint() in BodyAtlas.tsx).
const plate = sharp(join(root, 'public/maps/front-xl.webp')).ensureAlpha()
const { data, info } = await plate.raw().toBuffer({ resolveWithObject: true })
const ids = await sharp(join(root, 'public/maps/front-xl-id.png')).ensureAlpha().raw().toBuffer()
const red = [229, 37, 42]
let x0 = info.width
let x1 = 0
let y0 = info.height
for (let i = 0; i < info.width * info.height; i++) {
  const o = i * 4
  if (data[o + 3] < 40) continue
  const x = i % info.width
  const y = (i / info.width) | 0
  if (y < y0) y0 = y
  if (y < info.height * 0.3) {
    if (x < x0) x0 = x
    if (x > x1) x1 = x
  }
  if (!RED.has(ids[o])) continue
  const lum = (data[o] * 0.3 + data[o + 1] * 0.59 + data[o + 2] * 0.11) / 255
  const spec = Math.max(0, lum - 0.74) * 1.35
  for (let c = 0; c < 3; c++) data[o + c] = Math.min(255, red[c] * (0.18 + lum * 1.28) + 255 * spec)
}
const body = await sharp(data, { raw: info }).png().toBuffer()
const cx = (x0 + x1) / 2
const shoulders = x1 - x0
// Centre of the crop: the breastbone, a bit under the chest.
const cy = y0 + info.height * 0.262

/** A square crop of the torso, `zoom` times as wide as the shoulders. */
async function icon(size, zoom, { bg = BG, round = false } = {}) {
  const side = Math.round(shoulders * zoom)
  const pad = side
  const art = await sharp(await sharp(body).extend({ top: pad, bottom: pad, left: pad, right: pad, background: '#0000' }).png().toBuffer())
    .extract({ left: Math.round(cx - side / 2 + pad), top: Math.round(cy - side / 2 + pad), width: side, height: side })
    .resize(size, size)
    .png()
    .toBuffer()
  let img = sharp({ create: { width: size, height: size, channels: 4, background: bg } }).composite([{ input: art }])
  if (round) {
    const r = typeof round === 'number' ? (size * round) / 2 : size / 2
    const mask = Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}"/></svg>`)
    img = sharp(await img.png().toBuffer()).composite([{ input: mask, blend: 'dest-in' }])
  }
  return img.png({ compressionLevel: 9 })
}

const web = join(root, 'public/icons')
mkdirSync(web, { recursive: true })
await (await icon(48, 0.86)).toFile(join(web, 'favicon-48.png'))
await (await icon(180, 0.92)).toFile(join(web, 'apple-touch-icon.png'))
await (await icon(192, 0.92)).toFile(join(web, 'icon-192.png'))
await (await icon(512, 0.92)).toFile(join(web, 'icon-512.png'))
await (await icon(512, 1.12)).toFile(join(web, 'maskable-512.png'))

const res = join(root, 'android/app/src/main/res')
if (existsSync(res)) {
  for (const [name, k] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
    const dir = join(res, `mipmap-${name}`)
    mkdirSync(dir, { recursive: true })
    await (await icon(48 * k, 0.92)).toFile(join(dir, 'ic_launcher.png'))
    await (await icon(48 * k, 1, { round: true })).toFile(join(dir, 'ic_launcher_round.png'))
    await (await icon(108 * k, 1.4, { bg: '#0000' })).toFile(join(dir, 'ic_launcher_foreground.png'))
  }
  mkdirSync(join(res, 'drawable-nodpi'), { recursive: true })
  // Android masks the splash icon to a circle two thirds of its size.
  await (await icon(960, 1.5, { round: 2 / 3 })).toFile(join(res, 'drawable-nodpi/splash_icon.png'))
}
console.log('icons written')
