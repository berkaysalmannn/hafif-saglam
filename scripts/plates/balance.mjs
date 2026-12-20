// Balances the figure: narrower trunk, bigger and slightly longer legs. Moves the art, outline and muscle ids together,
// so every muscle stays tappable where it is drawn. Reads stage 3 (legs.mjs), writes stage 4 for export.mjs.
import sharp from 'sharp'
const A = '.art/work', W = 2160, H = 4320, CX = 1060, HALF = 440
// [row, width factor, height factor], rows in the source picture
const KNOTS = [
  [0, 0.97, 1], [520, 0.96, 1], [740, 0.89, 0.96], [1350, 0.89, 0.96], [1800, 0.94, 0.96], [2100, 1.01, 0.98], [2450, 1.11, 1.04],
  [2800, 1.15, 1.04], [3060, 1.12, 1.04], [3350, 1.16, 1.04], [3700, 1.12, 1.04], [4000, 1.08, 1], [4320, 1.08, 1],
]
const at = (y, c) => {
  let i = 1
  while (i < KNOTS.length - 1 && y > KNOTS[i][0]) i++
  const a = KNOTS[i - 1], b = KNOTS[i]
  let t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])))
  t = t * t * (3 - 2 * t)
  return a[c] + (b[c] - a[c]) * t
}
// Source row for each output row
const rows = new Float32Array(H).fill(H)
for (let y = 0, Y = 0, n = 0; n < H; y += 0.25) { Y += 0.25 * at(y, 2); while (n < H && n <= Y) rows[n++] = y }
const srcX = (X, s) => {
  const d = X - CX
  if (s <= 1) return CX + d / s
  // Past the legs the hands only move along, they do not grow
  return Math.abs(d) <= HALF * s ? CX + d / s : X - Math.sign(d) * HALF * (s - 1)
}
const cubic = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
const load = (f, n) => sharp(f).toColourspace(n === 1 ? 'b-w' : 'srgb').raw().toBuffer({ resolveWithObject: true })

for (const v of ['front', 'back']) {
  const grey = async (k) => sharp(`${A}/${v}-${k}3.png`).extractChannel(0).raw().toBuffer()
  const art = await grey('comp'), shape = await grey('shape')
  const { data: ids, info } = await load(`${A}/${v}-id3.png`, 3)
  const n = info.channels
  const warp = (src) => {
    const out = Buffer.alloc(W * H)
    for (let Y = 0; Y < H; Y++) {
      const y = rows[Y], y0 = Math.floor(y), ty = y - y0, s = at(y, 1)
      if (y0 >= H - 2) continue
      for (let X = 0; X < W; X++) {
        const x = srcX(X, s), x0 = Math.floor(x), tx = x - x0
        if (x0 < 1 || x0 >= W - 2) continue
        const r = (j) => { const o = Math.min(H - 1, Math.max(0, y0 + j)) * W + x0; return cubic(src[o - 1], src[o], src[o + 1], src[o + 2], tx) }
        out[Y * W + X] = Math.min(255, Math.max(0, Math.round(cubic(r(-1), r(0), r(1), r(2), ty))))
      }
    }
    return out
  }
  const id = Buffer.alloc(W * H * n)
  for (let Y = 0; Y < H; Y++) {
    const y = Math.round(rows[Y]), s = at(rows[Y], 1)
    if (y >= H) continue
    for (let X = 0; X < W; X++) {
      const x = Math.round(srcX(X, s))
      if (x >= 0 && x < W) ids.copy(id, (Y * W + X) * n, (y * W + x) * n, (y * W + x + 1) * n)
    }
  }
  const raw = { raw: { width: W, height: H, channels: 1 } }
  await sharp(warp(art), raw).png().toFile(`${A}/${v}-comp4.png`)
  await sharp(warp(shape), raw).png().toFile(`${A}/${v}-shape4.png`)
  await sharp(id, { raw: { width: W, height: H, channels: n } }).png().toFile(`${A}/${v}-id4.png`)
}
