// Athletic build: broader shoulders and lats, narrower waist, and an even six-pack mirrored around the middle line.
// Reads stage 5 (hands-turn.mjs), writes stage 6. Art, outline and muscle ids move together.
import sharp from 'sharp'
const A = '.art/work', W = 2160, H = 4320
const smooth = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k) }
const line = (pts) => {
  const t = new Float32Array(H)
  for (let y = 0, i = 1; y < H; y++) {
    while (i < pts.length - 1 && y > pts[i][0]) i++
    const [a, b] = [pts[i - 1], pts[i]], k = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])))
    t[y] = a[1] + (b[1] - a[1]) * k
  }
  const out = new Float32Array(H) // rounded corners
  for (let y = 0; y < H; y++) { let s = 0, n = 0; for (let j = -30; j <= 30; j += 3) { s += t[Math.min(H - 1, Math.max(0, y + j))]; n++ } out[y] = s / n }
  return out
}
// How far the side of the trunk and the arm move outwards, by row
const move = (d) => ({
  side: line([[640, 0], [820, 26], [1150 + d, 38], [1330 + d, 34], [1480 + d, 8], [1640 + d, -26], [1770 + d, -48], [1880 + d, -40], [2010 + d, -12], [2110 + d, 0]]),
  arm: line([[640, 0], [820, 26], [1150 + d, 38], [1330 + d, 36], [1500, 32], [1700, 22], [1900, 8], [1990, 0]]),
})
// Side of the trunk (T) and inner side of the arm (A), left and right, by row
const V = {
  front: {
    c: 1000, ...move(0),
    TL: line([[1100, 655], [1300, 660], [1500, 665], [1700, 715], [1800, 700], [1900, 680], [2000, 690]]),
    AL: line([[1100, 650], [1300, 655], [1500, 655], [1700, 693], [1800, 675], [1900, 615], [2000, 560]]),
    TR: line([[1100, 1335], [1300, 1345], [1500, 1330], [1600, 1315], [1700, 1290], [1800, 1290], [1900, 1325], [2000, 1380]]),
    AR: line([[1100, 1342], [1300, 1352], [1500, 1395], [1700, 1400], [1800, 1420], [1900, 1450], [2000, 1490]]),
  },
  back: {
    c: 1120, ...move(-50),
    TL: line([[1100, 830], [1300, 815], [1450, 772], [1600, 725], [1700, 718], [1800, 705], [1900, 690], [2000, 690]]),
    AL: line([[1100, 825], [1300, 808], [1450, 764], [1600, 700], [1700, 680], [1800, 640], [1900, 600], [2000, 560]]),
    TR: line([[1100, 1462], [1200, 1442], [1300, 1425], [1400, 1405], [1500, 1385], [1600, 1345], [1700, 1310], [1800, 1295], [1900, 1370], [2000, 1410]]),
    AR: line([[1100, 1468], [1200, 1460], [1300, 1440], [1400, 1432], [1500, 1425], [1600, 1420], [1700, 1415], [1800, 1430], [1900, 1460], [2000, 1490]]),
  },
}
const push = (v, x, y) => {
  const s = V[v], right = x > s.c, T = right ? s.TR[y] : s.TL[y], G = right ? s.AR[y] : s.AL[y]
  const d = Math.abs(x - s.c), t = Math.abs(T - s.c), g = Math.abs(G - s.c)
  let m
  // On the left the arm covers the waist, so pulling it in would open a hole
  const side = right ? s.side[y] : s.side[y] < 0 ? s.side[y] * 0.2 : s.side[y]
  if (d <= t) m = side * (d / t) ** 1.4
  else if (d < g) m = side + (s.arm[y] - side) * ((d - t) / (g - t))
  else m = s.arm[y] * (1 + 0.35 * Math.min(1, (d - g) / 170)) // fuller arm
  return right ? m : -m
}
// Six-pack: middle line and the outer edges
const MID = line([[1215, 865], [1300, 872], [1400, 873], [1500, 877], [1600, 884], [1700, 890], [1800, 900], [1900, 905], [2000, 912], [2080, 922], [2130, 935]])
const RO = line([[1215, 880], [1240, 920], [1262, 945], [1282, 990], [1300, 1000], [1350, 1020], [1400, 1022], [1600, 1032], [1700, 1034], [1800, 1034], [1900, 1030], [2000, 1018], [2060, 998]])
const LO = line([[1215, 855], [1240, 812], [1262, 785], [1282, 738], [1350, 708], [1400, 698], [1440, 706], [1550, 738], [1600, 746], [1700, 762], [1800, 764], [1900, 766], [1950, 776], [2000, 796], [2060, 826]])
const evenness = (y) => smooth((y - 1215) / 40) * smooth((2085 - y) / 130)
const abs = (x, y) => {
  const k = evenness(y)
  if (!k) return x
  const m = MID[y], r = RO[y] - m
  if (x >= m) {
    const o = x - RO[y]
    return o > 1 && o < 70 ? x + 24 * (1 - o / 70) : x // paint splashes beside the edge
  }
  const edge = m - r, l = LO[y]
  if (x >= edge) return 2 * m - x
  const far = 655
  return x <= far ? x : x + ((l - edge) * (x - far)) / (edge - far)
}
const cubic = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
for (const v of ['front', 'back']) {
  const grey = (k) => sharp(`${A}/${v}-${k}5.png`).extractChannel(0).raw().toBuffer()
  const art = await grey('comp'), shape = await grey('shape')
  const { data: ids, info } = await sharp(`${A}/${v}-id5.png`).toColourspace('srgb').raw().toBuffer({ resolveWithObject: true })
  const n = info.channels, a2 = Buffer.from(art), s2 = Buffer.from(shape), i2 = Buffer.from(ids)
  for (let y = 600; y < 2140; y++) for (let X = 2, p = 2, to = 2 + push(v, 2, y), last = to; X < W - 3; X++) {
    // Walk along the row to the source point that lands on X
    while (to < X && p < W - 3) { last = to; p++; to = Math.max(last + 0.02, p + push(v, p, y)) }
    const x = to > last ? p - Math.min(1, Math.max(0, (to - X) / (to - last))) : p
    const i = y * W + X, k = v === 'front' ? evenness(y) : 0
    if (x < 2 || x > W - 4) continue
    const sample = (b, x) => { const x0 = Math.floor(x), t = x - x0, o = y * W + x0; return Math.min(255, Math.max(0, Math.round(cubic(b[o - 1], b[o], b[o + 1], b[o + 2], t)))) }
    const even = k ? abs(x, y) : x
    const at = (b) => (k ? sample(b, x) * (1 - k) + sample(b, even) * k : sample(b, x))
    a2[i] = at(art); s2[i] = at(shape)
    const f = (y * W + Math.round(k > 0.5 ? even : x)) * n
    ids.copy(i2, i * n, f, f + n)
  }
  const raw = { raw: { width: W, height: H, channels: 1 } }
  await sharp(a2, raw).png().toFile(`${A}/${v}-comp6.png`)
  await sharp(s2, raw).png().toFile(`${A}/${v}-shape6.png`)
  await sharp(i2, { raw: { width: W, height: H, channels: n } }).png().toFile(`${A}/${v}-id6.png`)
}
