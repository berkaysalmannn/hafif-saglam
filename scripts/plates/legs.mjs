// Puts the redrawn legs under the trunk and builds their muscle map: markers grow until they meet at the dark contour lines.
// Reads {view}-comp2|shape2|id2.png and .art/work/{view}-legs.png, writes {view}-comp3|shape3|id3.png (export.mjs prefers them).
import sharp from 'sharp'
import fs from 'node:fs'
import { spread } from './spread.mjs'
import { R } from './legs-in.mjs'
import { MARKS } from './legs-marks.mjs'
const A = '.art/work', W = 2160, H = 4320, w = R.width, h = R.height
// Row where the thighs part
const JOIN = { front: 800, back: 640 }
const KEEP = 99, NONE = 98, OUT = 97
const one = { raw: { width: W, height: H, channels: 1 } }
const blur = (b, s) => sharp(Buffer.from(b), { raw: { width: w, height: h, channels: 1 } }).blur(s).extractChannel(0).raw().toBuffer()
const smooth = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k) }

for (const v of ['front', 'back']) {
  if (!MARKS[v] || !fs.existsSync(`${A}/${v}-legs.png`)) continue
  const art = await sharp(`${A}/${v}-comp2.png`).extractChannel(0).raw().toBuffer()
  const alpha = await sharp(`${A}/${v}-shape2.png`).extractChannel(0).raw().toBuffer()
  const ids = await sharp(`${A}/${v}-id2.png`).ensureAlpha().raw().toBuffer()
  const leg = await sharp(`${A}/${v}-legs.png`).extractChannel(0).raw().toBuffer()

  // Outline: background is the dark area reachable from the border
  const near = await blur(leg, 2)
  let out = new Uint8Array(w * h)
  let q = []
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) { out[y * w + x] = 1; q.push(y * w + x) }
  for (let x = 0; x < w; x++) { out[(h - 1) * w + x] = 1; q.push((h - 1) * w + x) }
  while (q.length) { const i = q.pop(), x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !out[j] && near[j] < 26) { out[j] = 1; q.push(j) } }
  // Dark contour lines leak into the figure: close them
  out = spread(spread(out, w, h, 7, 0), w, h, 7, 1)
  // Shadow between the thighs and small enclosed gaps belong to the figure
  for (let y = 0; y < JOIN[v]; y++) {
    let a = 0, b = w - 1
    while (a < w && out[y * w + a]) a++
    while (b > a && out[y * w + b]) b--
    for (let x = a; x <= b; x++) out[y * w + x] = 0
  }
  const edge = (await blur(out.map((k) => (k ? 0 : 255)), 4)).map((k) => 255 * smooth((k / 255 - 0.36) / 0.28))

  // Watershed: brightest pixels first, so regions meet in the dark lines
  const label = new Uint8Array(w * h)
  const height = await blur(leg, 2.5)
  const heap = Array.from({ length: 256 }, () => [])
  for (let i = 0; i < w * h; i++) if (out[i]) label[i] = OUT
  for (const [k, lines] of Object.entries(MARKS[v])) for (const line of lines) for (let s = 1; s < line.length; s++) {
    const [a, b] = [line[s - 1], line[s]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))
    for (let t = 0; t <= n; t++) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const i = Math.round(a[1] + ((b[1] - a[1]) * t) / n + dy) * w + Math.round(a[0] + ((b[0] - a[0]) * t) / n + dx)
      if (i >= 0 && i < w * h && !label[i]) { label[i] = k === 'K' ? KEEP : +k || NONE; heap[255].push(i) }
    }
  }
  for (let level = 255; level >= 0; ) {
    if (!heap[level].length) { level--; continue }
    const ring = heap[level]
    heap[level] = []
    for (const i of ring) {
      const x = i % w
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !label[j]) { label[j] = label[i]; heap[Math.min(level, height[j])].push(j) }
    }
  }

  // Round off ragged region borders
  const best = new Uint8Array(w * h), now = label.slice()
  for (const n of new Set(now)) {
    const b = await blur(now.map((k) => (k === n ? 255 : 0)), 5)
    for (let i = 0; i < w * h; i++) if (b[i] > best[i]) { best[i] = b[i]; label[i] = n }
  }

  // The old trunk may be a little wider than its redrawn copy
  const trunk = spread(label.map((k) => +(k === KEEP)), w, h, 26, 1)
  for (let i = 0; i < w * h; i++) if (label[i] === OUT && trunk[i]) label[i] = KEEP

  // Hands and forearms stay in front of the legs
  const hand = new Uint8Array(W * H)
  q = []
  for (let i = 0; i < W * H; i++) if (ids[i * 4] >= 11 && ids[i * 4] <= 13) { hand[i] = 1; q.push(i) }
  for (let s = 0; s < 12; s++) { const n = []; for (const i of q) for (const j of [i - 1, i + 1, i - W, i + W]) if (!hand[j] && !ids[j * 4]) { hand[j] = 1; n.push(j) } q = n }

  const keep = await blur(label.map((k) => (k === KEEP ? 255 : 0)), 3)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = (y + R.top) * W + x + R.left
    if (hand[o]) continue
    const k = (1 - keep[i] / 255) * smooth(y / 90)
    const oldA = alpha[o], a = 255 * smooth(((oldA * (1 - k) + edge[i] * k) / 255 - 0.25) / 0.5)
    art[o] = art[o] * (1 - k) + leg[i] * k
    alpha[o] = a
    if (k > 0.5) { const n = label[i]; ids[o * 4] = n >= OUT || a < 128 ? 0 : n; ids[o * 4 + 1] = 0 }
  }
  await sharp(art, one).png().toFile(`${A}/${v}-comp3.png`)
  await sharp(alpha, one).png().toFile(`${A}/${v}-shape3.png`)
  await sharp(ids, { raw: { width: W, height: H, channels: 4 } }).png().toFile(`${A}/${v}-id3.png`)

  // Check picture: art, and the map tinted over it
  const c = Buffer.alloc(w * h * 3)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y + R.top) * W + x + R.left, n = ids[o * 4], g = (art[o] * alpha[o]) / 255, p = (y * w + x) * 3; const t = n ? [(n * 67) % 256, (n * 131) % 256, (n * 29) % 256] : [g, g, g]; for (let q = 0; q < 3; q++) c[p + q] = Math.min(255, g * 0.7 + t[q] * 0.45 * (n ? 1 : 0.6)) }
  const raw3 = { raw: { width: w, height: h, channels: 3 } }
  const plain = await sharp(art, one).extract(R).toColourspace('srgb').png().toBuffer()
  await sharp({ create: { width: w * 2, height: h, channels: 3, background: '#000' } }).composite([{ input: plain, left: 0, top: 0 }, { input: await sharp(c, raw3).png().toBuffer(), left: w, top: 0 }]).png().toFile(`${A}/${v}-legs-check.png`)
}
