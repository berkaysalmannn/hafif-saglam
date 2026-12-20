// Lays the second-round parts (crops2.mjs) over the round-1 blend. `free` parts (hands) also bring a new outline.
// Reads {view}-comp|base|id.png, writes {view}-comp2|shape2|id2.png, which export.mjs prefers when present.
import sharp from 'sharp'
import fs from 'node:fs'
const A = '.art/work', OUT = '.art/out2', W = 2160, H = 4320
const C = JSON.parse(fs.readFileSync(`${A}/crops2.json`))
const raw1 = { raw: { width: W, height: H, channels: 1 } }
const smooth = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k) }
const blur1 = (b, w, h, s) => sharp(Buffer.from(b), { raw: { width: w, height: h, channels: 1 } }).blur(s).extractChannel(0).raw().toBuffer()

// Grows labels from seeds (label > 0) over cells where open[i] is true
function flood(label, open, w, h) {
  let q = []
  for (let i = 0; i < w * h; i++) if (label[i]) q.push(i)
  while (q.length) {
    const n = []
    for (const i of q) {
      const x = i % w
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
        if (j >= 0 && j < w * h && !label[j] && open(j)) { label[j] = label[i]; n.push(j) }
    }
    q = n
  }
  return label
}

// Grows (on = 1) or shrinks (on = 0) a 0/1 mask by r pixels
function spread(m, w, h, r, on) {
  for (const [du, n, len, line] of [[1, h, w, w], [w, w, h, 1]]) {
    const o = m.slice()
    for (let a = 0; a < n; a++) for (let b = 0; b < len; b++) {
      const i = a * line + b * du
      if (m[i] === on) for (let c = Math.max(0, b - r); c <= Math.min(len - 1, b + r); c++) o[a * line + c * du] = on
    }
    m = o
  }
  return m
}

for (const v of ['front', 'back']) {
  const art = await sharp(`${A}/${v}-comp.png`).extractChannel(0).raw().toBuffer()
  const alpha = await sharp(`${A}/${v}-base.png`).ensureAlpha().extractChannel(3).raw().toBuffer()
  const ids = await sharp(`${A}/${v}-id.png`).ensureAlpha().raw().toBuffer()
  for (const [n, c] of Object.entries(C)) {
    const f = `${OUT}/${n}.png`
    if (c.view !== v || !fs.existsSync(f)) continue
    const { width: w, height: h, left: l, top: t } = c
    const at = (x, y) => (y + t) * W + x + l
    const d = await sharp(f).resize(w, h, { fit: 'fill', kernel: 'lanczos3' }).extractChannel(0).raw().toBuffer()

    // Small shift that best matches the template; for hands only the arm part above the wrist counts
    const yEnd = c.free ? Math.round(h * 0.2) : h - 30
    const corr = (dx, dy) => {
      let a = 0, b = 0, ab = 0, aa = 0, bb = 0, m = 0
      for (let y = 26; y < yEnd; y += 4) for (let x = 26; x < w - 26; x += 4) {
        const g = art[at(x, y)], q = d[(y + dy) * w + x + dx]
        a += g; b += q; ab += g * q; aa += g * g; bb += q * q; m++
      }
      return (ab - (a * b) / m) / Math.sqrt((aa - (a * a) / m) * (bb - (b * b) / m))
    }
    let best = [-1, 0, 0]
    for (let dy = -24; dy <= 24; dy += 2) for (let dx = -24; dx <= 24; dx += 2) { const k = corr(dx, dy); if (k > best[0]) best = [k, dx, dy] }
    const [, dx, dy] = best
    console.log(n, 'corr0', corr(0, 0).toFixed(3), 'best', best[0].toFixed(3), dx, dy)
    const px = (x, y) => (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h ? 0 : d[(y + dy) * w + x + dx])

    if (!c.free) {
      const F = Math.min(w, h) * 0.12
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const o = at(x, y), e = Math.min(x, y, l + w >= W ? 1e9 : w - 1 - x, h - 1 - y) - 24
        const k = smooth(e / F)
        art[o] = art[o] * (1 - k) + px(x, y) * k
      }
      continue
    }

    // Hands. 1 = arm/hand of the template, 2 = leg or trunk, which must stay as it is
    const label = new Uint8Array(w * h)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const id = ids[at(x, y) * 4]; label[y * w + x] = !id ? 0 : id <= 13 ? 1 : 2 }
    flood(label, (i) => alpha[at(i % w, (i / w) | 0)] > 100, w, h)
    // Shreds of the old fingertips stick to the thigh: thin bits there belong to the hand
    const core = spread(spread(label.map((k) => +(k === 2)), w, h, 12, 0), w, h, 12, 1)
    for (let i = (w * (h * 0.68)) | 0; l > W / 2 && i < w * h * 0.9; i++) if (label[i] === 2 && !core[i]) label[i] = 1
    const lit = Buffer.alloc(w * h)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) lit[y * w + x] = label[y * w + x] === 2 ? 0 : px(x, y) > 20 ? 255 : 0
    const soft = await blur1(lit, w, h, 2.2)
    // Connected to the arm at the top; then fill holes; background = reachable from the crop border
    const hand = new Uint8Array(w * h)
    for (let i = 60 * w; i < w * h; i++) if (label[i] === 1 && soft[i] > 110) hand[i] = 1
    flood(hand, (i) => soft[i] > 110, w, h)
    const bg = new Uint8Array(w * h)
    for (let x = 0; x < w; x++) { if (!hand[x]) bg[x] = 1; if (!hand[(h - 1) * w + x]) bg[(h - 1) * w + x] = 1 }
    for (let y = 0; y < h; y++) { if (!hand[y * w]) bg[y * w] = 1; if (!hand[y * w + w - 1]) bg[y * w + w - 1] = 1 }
    flood(bg, (i) => !hand[i], w, h)
    // Dark contour lines leave cracks: close them, but only above the fingers
    const full = spread(spread(bg.map((k) => 1 - k), w, h, 7, 1), w, h, 7, 0)
    for (let i = (w * Math.round(h * 0.5)); i < w * h; i++) full[i] = 1 - bg[i]
    const solid = Buffer.alloc(w * h)
    for (let i = 0; i < w * h; i++) solid[i] = full[i] && label[i] !== 2 ? 255 : 0
    const edge = await blur1(solid, w, h, 1.6)
    const y0 = h * 0.1, F = h * 0.1
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, o = at(x, y)
      if (label[i] === 2) continue
      const k = smooth((y - y0) / F)
      art[o] = art[o] * (1 - k) + px(x, y) * k
      alpha[o] = alpha[o] * (1 - k) + edge[i] * k
      // The whole hand selects the forearm muscle of that side
      if (y > h * 0.3) { ids[o * 4] = edge[i] > 127 ? (v === 'front' ? 12 : 13) : 0; ids[o * 4 + 1] = 0 }
      else if (edge[i] < 128 && k > 0.5) ids[o * 4] = ids[o * 4 + 1] = 0
    }
  }
  // Pinholes and ragged bits along the waist show on the light theme
  const soft = await blur1(alpha, W, H, 6)
  for (let i = W * 1250; i < W * 2050; i++) {
    const x = i % W, k = x > 560 && x < 1420 ? 255 * smooth((soft[i] / 255 - 0.4) / 0.2) : 0
    if (k > alpha[i]) { art[i] *= 0.3 + (0.7 * alpha[i]) / k; alpha[i] = k }
  }
  // Small enclosed holes (the gap beside the abs); the larger one between arm and hip is real
  const seen = new Uint8Array(W * H)
  for (let s = W * 1250; s < W * 2050; s++) {
    if (seen[s] || alpha[s] > 200) continue
    const part = [s]
    seen[s] = 1
    for (let n = 0; n < part.length; n++) for (const j of [part[n] - 1, part[n] + 1, part[n] - W, part[n] + W])
      if (j >= 0 && j < W * H && !seen[j] && alpha[j] <= 200) { seen[j] = 1; part.push(j) }
    if (part.length < 9000) for (const i of part) { art[i] *= alpha[i] / 255; alpha[i] = 255 }
  }
  await sharp(art, raw1).png().toFile(`${A}/${v}-comp2.png`)
  await sharp(alpha, raw1).png().toFile(`${A}/${v}-shape2.png`)
  await sharp(ids, { raw: { width: W, height: H, channels: 4 } }).png().toFile(`${A}/${v}-id2.png`)
}
const c = []
let x = 0
for (const v of ['front', 'back']) {
  const a = await sharp(`${A}/${v}-shape2.png`).extractChannel(0).raw().toBuffer()
  const g = await sharp(`${A}/${v}-comp2.png`).extractChannel(0).raw().toBuffer()
  for (let i = 0; i < g.length; i++) g[i] = (g[i] * a[i]) / 255
  c.push({ input: await sharp(g, raw1).resize({ height: 1500 }).png().toBuffer(), left: x, top: 0 })
  x += 760
}
await sharp({ create: { width: x, height: 1500, channels: 3, background: '#000' } }).composite(c).png().toFile(`${A}/layer2-check.png`)
