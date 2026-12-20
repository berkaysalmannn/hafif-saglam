// The painter drew the back of the hand for front-8, but that view shows the palm: rebuild it from the mirrored front-9 palm.
import sharp from 'sharp'
const K = 2, w = 490 * K, h = 654 * K, O = '.art/out2'
const ANGLE = +(process.argv[2] ?? 24), SCALE = +(process.argv[3] ?? 1.02), FROM = [262, 165], TO = [327, 130]
const grey = (f, flop) => { let i = sharp(f).resize(w, h, { fit: 'fill' }); if (flop) i = i.flop(); return i.extractChannel(0).raw().toBuffer() }
const arm = await grey(`${O}/front-8-orig.png`), palm = await grey(`${O}/front-9-hand-right.png`, true)
// Limit that keeps the mirrored hip out (x at given y)
const limit = (y) => (y < 370 ? 366 : y < 480 ? 366 + ((y - 370) * 56) / 110 : 420)
const a = (ANGLE * Math.PI) / 180, cos = Math.cos(a) / SCALE, sin = Math.sin(a) / SCALE
const pick = (x, y) => {
  if (x < 0 || y < 0 || x > 488 || y > 652 || x > limit(y)) return 0
  x *= K; y *= K
  const i = x | 0, j = y | 0, u = x - i, v = y - j, p = j * w + i
  return (palm[p] * (1 - u) + palm[p + 1] * u) * (1 - v) + (palm[p + w] * (1 - u) + palm[p + w + 1] * u) * v
}
const out = Buffer.alloc(w * h)
for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
  const x = i / K, y = j / K, dx = x - TO[0], dy = y - TO[1]
  const line = 172 - ((x - 240) * 42) / 175 // lower edge of the wrist band
  const k = Math.min(1, Math.max(0, (y - line) / 4 + 0.5))
  const hand = pick(FROM[0] + dx * cos + dy * sin, FROM[1] - dx * sin + dy * cos)
  out[j * w + i] = arm[j * w + i] * (1 - k) + hand * k
}
await sharp(out, { raw: { width: w, height: h, channels: 1 } }).png().toFile(`${O}/front-8-hand-left.png`)
