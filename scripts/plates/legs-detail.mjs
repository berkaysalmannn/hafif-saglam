// Scales the chosen leg drawings up to the crop size and lays the high-detail repaints over them where they exist.
import sharp from 'sharp'
import fs from 'node:fs'
import { R } from './legs-in.mjs'
const w = R.width, h = R.height, pw = 864, ph = 1152, F = 110
const smooth = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k) }
const SRC = { front: '.art/out3/front-legs-a.png', back: '.art/out4/back-legs-d.png' }
const PARTS = {
  front: [['.art/out4/front-1-thighs.png', 214, 30], ['.art/out4/front-2-knees.png', 214, 680], ['.art/out4/front-3-feet.png', 214, 1218]],
  back: [['.art/out5/back-1-thighs.png', 190, 330], ['.art/out5/back-2-knees.png', 190, 860], ['.art/out5/back-3-feet.png', 190, 1218]],
}
const raw = { raw: { width: w, height: h, channels: 1 } }
for (const v of ['front', 'back']) {
  const base = await sharp(SRC[v]).resize(w, h, { fit: 'fill', kernel: 'lanczos3' }).sharpen({ sigma: 1.6, m1: 1.2, m2: 2.4 }).extractChannel(0).raw().toBuffer()
  const sum = new Float32Array(w * h), wt = new Float32Array(w * h)
  for (const [f, l, t] of PARTS[v]) {
    if (!fs.existsSync(f)) continue
    const d = await sharp(f).resize(pw, ph, { fit: 'fill', kernel: 'lanczos3' }).extractChannel(0).raw().toBuffer()
    const corr = (dx, dy) => {
      let a = 0, b = 0, ab = 0, aa = 0, bb = 0, n = 0
      for (let y = 20; y < ph - 20; y += 6) for (let x = 20; x < pw - 20; x += 6) { const g = base[(y + t) * w + x + l], q = d[(y + dy) * pw + x + dx]; a += g; b += q; ab += g * q; aa += g * g; bb += q * q; n++ }
      return (ab - (a * b) / n) / Math.sqrt((aa - (a * a) / n) * (bb - (b * b) / n))
    }
    let best = [-1, 0, 0]
    for (let dy = -16; dy <= 16; dy += 2) for (let dx = -16; dx <= 16; dx += 2) { const k = corr(dx, dy); if (k > best[0]) best = [k, dx, dy] }
    console.log(f, best)
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
      const sx = x + best[1], sy = y + best[2]
      if (sx < 0 || sy < 0 || sx >= pw || sy >= ph) continue
      const k = smooth(Math.min(x / 20, (pw - 1 - x) / 20, y / F, (ph - 1 - y) / F)), o = (y + t) * w + x + l
      sum[o] += k * d[sy * pw + sx]; wt[o] += k
    }
  }
  const out = Buffer.alloc(w * h)
  for (let i = 0; i < w * h; i++) { const k = Math.min(1, wt[i]); out[i] = wt[i] ? (sum[i] / wt[i]) * k + base[i] * (1 - k) : base[i] }
  await sharp(out, raw).png().toFile(`.art/work/${v}-legs.png`)
}
