// Turns the blended plates into the sizes the app loads. Outline and muscle ids come from our own template.
import sharp from 'sharp'
import fs from 'node:fs'
const A = '.art/work', W = 2160, H = 4320
const SIZES = { xl: [2160, 4320, 90], lg: [1200, 2400, 90], sm: [480, 960, 88] }
// Deep blacks, bright silver highlights
const curve = Float32Array.from({ length: 256 }, (_, i) => {
  const x = Math.min(1, Math.max(0, (i / 255 - 0.04) * 1.38))
  return 255 * (x * 0.45 + x * x * (3 - 2 * x) * 0.55)
})
const smooth = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k) }
/** Blur that ignores everything outside the figure. */
async function tone(g, shape, sigma) {
  const raw = { raw: { width: W, height: H, channels: 1 } }, f = 4
  const soft = (b) => sharp(b, raw).resize(W / f, H / f).blur(sigma / f).toColourspace('b-w').raw().toBuffer()
    .then((s) => sharp(s, { raw: { width: W / f, height: H / f, channels: 1 } }).resize(W, H, { kernel: 'cubic' }).toColourspace('b-w').raw().toBuffer())
  const [a, b] = await Promise.all([soft(Buffer.from(g.map((k, i) => (k * shape[i]) / 255))), soft(shape)])
  return Float32Array.from(a, (k, i) => (255 * k) / Math.max(24, b[i]))
}
/** Evens out the light over the body and lays a soft white sheen on the swell of each muscle. */
async function light(art, shape) {
  const g = art.map((k) => curve[k]), area = await tone(g, shape, 170), swell = await tone(g, shape, 22)
  return g.map((k, i) => {
    const gain = Math.min(1.45, Math.max(0.88, (122 / Math.max(30, area[i])) ** 0.6))
    const lit = 255 * (1 - Math.exp(-(k * gain) / 190)) * 1.22
    const sheen = 0.34 * smooth((swell[i] / Math.max(30, area[i]) - 0.9) / 0.6) * Math.sqrt(k / 255)
    return Math.min(252, Math.max(k, lit + (255 - Math.min(255, lit)) * sheen)) // never duller than before
  })
}
for (const v of ['front', 'back']) {
  // The latest stage wins: 5 = hands-turn.mjs, 4 = balance.mjs, 3 = legs.mjs, 2 = layer2.mjs, else compose.mjs
  const two = [5, 4, 3, 2].find((n) => fs.existsSync(`${A}/${v}-comp${n}.png`)) ?? ''
  const art = await sharp(`${A}/${v}-comp${two}.png`).greyscale().raw().toBuffer()
  const shape = await sharp(two ? `${A}/${v}-shape${two}.png` : `${A}/${v}-base.png`).extractChannel(two ? 0 : 3).raw().toBuffer()
  const lit = await light(art, shape)
  const out = Buffer.alloc(W * H * 4)
  for (let i = 0; i < W * H; i++) {
    const g = lit[i], o = i * 4
    out[o] = g * 0.975; out[o + 1] = g * 0.985; out[o + 2] = Math.min(255, g * 1.01)
    out[o + 3] = shape[i]
  }
  for (const [size, [w, h, quality]] of Object.entries(SIZES)) {
    const raw = { raw: { width: W, height: H, channels: 4 } }
    let img = sharp(out, raw).resize(w, h, { kernel: 'lanczos3' })
    if (size !== 'xl') img = img.sharpen({ sigma: 0.6 })
    await img.webp({ quality, alphaQuality: 100, effort: 6 }).toFile(`public/maps/${v}-${size}.webp`)
    await sharp(`${A}/${v}-id${two}.png`).resize(w, h, { kernel: 'nearest' }).png({ compressionLevel: 9 }).toFile(`public/maps/${v}-${size}-id.png`)
  }
}
