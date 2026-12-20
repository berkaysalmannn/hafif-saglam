// Turns the hands to a relaxed, natural stance: backs of the hands in front, palms behind, thumbs towards the body.
// The same hand seen from the other side is already drawn on the other plate, so it is moved over and bent to fit the wrist band.
// Reads stage 4 (balance.mjs), writes stage 5.
import sharp from 'sharp'
const A = '.art/work', W = 2160, H = 4320, BOTTOM = 2600
// band: ends of the wrist band's lower edge; own: which x belongs to the hand and not to the leg, by row
const HANDS = {
  'front-l': { band: [[349, 2097], [518, 2054]], cut: [[349, 2097], [505, 2086]], own: (x, y) => x < 530 && !(x > 393 && y > 2425) },
  'front-r': { band: [[1510, 2065], [1657, 2100]], own: (x, y) => x > 1433 + (Math.min(y, 2420) - 2060) * 0.065 },
  'back-l': { band: [[347, 2097], [517, 2063]], own: (x) => x < 540 },
  'back-r': { band: [[1508, 2058], [1655, 2093]], own: (x) => x > 1437 },
}
// The hands whose thumb lies closest to the palm, mirrored: the other two would need too much bending
HANDS['mirrorb-l'] = { band: [[W - 1 - 1655, 2093], [W - 1 - 1508, 2058]], own: (x, y) => HANDS['back-r'].own(W - 1 - x, y) }
HANDS['mirror-l'] = { band: [[W - 1 - 1657, 2100], [W - 1 - 1510, 2065]], own: (x, y) => HANDS['front-r'].own(W - 1 - x, y) }
// [target, source, turn in degrees (clockwise), size]
const MOVES = [['front-l', 'back-r', 8, 1.05], ['front-r', 'mirrorb-l', -5, 1], ['back-l', 'front-r', 8, 1.05], ['back-r', 'mirror-l', -5, 1]]
const BEND = 230

const smooth = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k) }
const cubic = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
const below = ([p, q], x, y) => y - (p[1] + ((x - p[0]) * (q[1] - p[1])) / (q[0] - p[0]))
const src = {}, out = {}
let n
for (const v of ['front', 'back']) {
  const grey = (k) => sharp(`${A}/${v}-${k}4.png`).extractChannel(0).raw().toBuffer()
  const { data: id, info } = await sharp(`${A}/${v}-id4.png`).toColourspace('srgb').raw().toBuffer({ resolveWithObject: true })
  n = info.channels
  src[v] = { art: await grey('comp'), shape: await grey('shape'), id }
  out[v] = { art: Buffer.from(src[v].art), shape: Buffer.from(src[v].shape), id: Buffer.from(id) }
}
const flip = (b, k) => {
  const o = Buffer.alloc(b.length)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) b.copy(o, (y * W + W - 1 - x) * k, (y * W + x) * k, (y * W + x + 1) * k)
  return o
}
src.mirror = { art: flip(src.front.art, 1), shape: flip(src.front.shape, 1), id: flip(src.front.id, n) }
src.mirrorb = { art: flip(src.back.art, 1), shape: flip(src.back.shape, 1), id: flip(src.back.id, n) }
// A source hand alone: nothing above the band, no leg
const alone = (name) => {
  const h = HANDS[name], s = src[name.split('-')[0]], shape = Buffer.alloc(W * H), art = Buffer.from(s.art)
  for (let y = 1990; y < BOTTOM; y++) for (let x = 0; x < W; x++) if (h.own(x, y) && below(h.cut ?? h.band, x, y) > 1) shape[y * W + x] = s.shape[y * W + x]
  if (name === 'back-r' || name === 'mirrorb-l') for (let y = 2070; y < 2300; y++) for (let x = 1506; x < 1545; x++) {
    const i = y * W + (name === 'back-r' ? x : W - 1 - x), from = 1506 + 32 * (1 - smooth((y - 2060) / 110))
    if (x < from || shape[i] > 200) continue
    art[i] = 26 + 30 * smooth((x - from) / 16) // torn edge: a calm, shaded rim
    shape[i] = 255 * smooth((x - from + 1) / 3)
  }
  // Little finger that touched the thigh: round its tip
  const tip = { 'front-r': 1480, 'mirror-l': W - 1 - 1480 }[name]
  if (tip) for (let y = 2335; y < 2440; y++) for (let k = 0; k < 60; k++) {
    const x = name === 'front-r' ? tip - k : tip + k, d = Math.hypot(k, y - 2388)
    shape[y * W + x] *= 1 - smooth((d - 25) / 3)
  }
  // Loose scraps go, only the hand itself stays
  const seen = new Uint8Array(W * H)
  let best = []
  for (let i = 1990 * W; i < BOTTOM * W; i++) {
    if (seen[i] || shape[i] < 60) continue
    const part = [i]
    seen[i] = 1
    for (let q = 0; q < part.length; q++) for (const j of [part[q] - 1, part[q] + 1, part[q] - W, part[q] + W]) if (!seen[j] && shape[j] >= 60) { seen[j] = 1; part.push(j) }
    if (part.length > best.length) best = part
  }
  const keep = new Uint8Array(W * H)
  for (const i of best) for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) keep[i + y * W + x] = 1
  for (let i = 0; i < W * H; i++) if (!keep[i]) shape[i] = 0
  return { art, id: s.id, shape }
}
const sample = (b, x, y) => {
  const x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0
  const r = (j) => { const o = (y0 + j) * W + x0; return cubic(b[o - 1], b[o], b[o + 1], b[o + 2], tx) }
  return Math.min(255, Math.max(0, cubic(r(-1), r(0), r(1), r(2), ty)))
}
const mid = ([p, q]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]

for (const [to, from, deg, size] of MOVES) {
  const o = out[to.split('-')[0]], T = HANDS[to], F = HANDS[from], s = alone(from)
  for (let y = 1990; y < BOTTOM; y++) for (let x = 0; x < W; x++) {
    if (Math.abs(x - mid(T.band)[0]) > 420 || !T.own(x + (y > 2370 ? 4 : 0), y)) continue
    const beside = (x < T.band[0][0] - 5 || x > T.band[1][0] + 5) && y > 2075
    if (below(T.band, x, y) <= 0 && !beside) continue
    const i = y * W + x
    o.shape[i] = 0; o.id[i * n] = o.id[i * n + 1] = 0
  }
  const c = Math.cos((deg * Math.PI) / 180), e = Math.sin((deg * Math.PI) / 180)
  const fb = F.cut ?? F.band, Mt = mid(T.band), Mf = mid(fb)
  const bt = [T.band[1][0] - T.band[0][0], T.band[1][1] - T.band[0][1]], bf = [fb[1][0] - fb[0][0], fb[1][1] - fb[0][1]]
  const ax = [-e, c] // the source's straight-down direction after the turn
  const det = bt[0] * ax[1] - bt[1] * ax[0]
  for (let y = 1990; y < BOTTOM; y++) for (let x = Math.round(Mt[0] - 420); x < Mt[0] + 420; x++) {
    const qx = x - Mt[0], qy = y - Mt[1]
    const a = (qx * ax[1] - qy * ax[0]) / det, b = (bt[0] * qy - bt[1] * qx) / det
    if (b < -6) continue
    const hx0 = (c * qx + e * qy) / size, hy = (-e * qx + c * qy) / size // plain turn
    const close = 1 - 0.14 * smooth((b - 60) / 330) // relaxed fingers lie closer together
    const wx = a * bf[0], wy = a * bf[1] + b / size // along the band
    const hx = hx0 / close, t = smooth(b / BEND)
    const X = Mf[0] + wx * (1 - t) + hx * t, Y = Mf[1] + wy * (1 - t) + hy * t
    if (X < 2 || X > W - 4 || Y < 1990 || Y > BOTTOM) continue
    const k = sample(s.shape, X, Y) / 255, i = y * W + x
    if (k < 0.01) continue
    const g = sample(s.art, X, Y), base = o.shape[i] / 255, al = k + base * (1 - k)
    o.art[i] = (g * k + o.art[i] * base * (1 - k)) / al
    o.shape[i] = 255 * al
    if (k > 0.5) { const f = (Math.round(Y) * W + Math.round(X)) * n; s.id.copy(o.id, i * n, f, f + n) }
  }
  // A clean contour under the wrist band
  for (let y = 1990; y < 2150; y++) for (let x = T.band[0][0] - 2; x < T.band[1][0] + 2; x++) {
    const i = y * W + x, d = Math.abs(below(T.band, x, y)), k = 1 - smooth((d - 3) / 3)
    o.art[i] *= 1 - 0.92 * k
    o.shape[i] = Math.max(o.shape[i], 255 * k)
  }
}
for (const v of ['front', 'back']) {
  const raw = { raw: { width: W, height: H, channels: 1 } }
  await sharp(out[v].art, raw).png().toFile(`${A}/${v}-comp5.png`)
  await sharp(out[v].shape, raw).png().toFile(`${A}/${v}-shape5.png`)
  await sharp(out[v].id, { raw: { width: W, height: H, channels: n } }).png().toFile(`${A}/${v}-id5.png`)
}
