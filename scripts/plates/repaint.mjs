// Stage 7: the whole figure repainted in one calm style (art8). It was painted over our own plate, so outline and
// muscle ids of stage 6 still fit; only the rim is taken from the new picture.
import sharp from 'sharp'
const A = '.art/work', W = 2160, H = 4320, N = W * H
// The hands come from their own picture. Everything in plate pixels.
// left/right: where the hand picture ends towards the thigh; band: upper edge of each wrist band, hands below it are plain skin
// thumb: the part of a hand that lies in front of the thigh
const HAND = {
  front: { left: 567, right: 1449, band: [[403, 2030, 516, 2050], [1504, 2030, 1637, 2054]], thumb: [[1460, 2140], [1438, 2184], [1425, 2220], [1424, 2250], [1417, 2280], [1410, 2310], [1406, 2345], [1401, 2370], [1405, 2380], [1420, 2389], [1436, 2384], [1446, 2373], [1458, 2348], [1464, 2320], [1472, 2285], [1482, 2265], [1490, 2200]] },
  back: { left: 567, right: 1433, band: [[390, 2044, 540, 2018], [1504, 2010, 1639, 2034]], thumb: [] },
}
const inside = (poly, x, y) => {
  let hit = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[i], [c, d] = poly[j]
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) hit = !hit
  }
  return hit
}
const raw = { raw: { width: W, height: H, channels: 1 } }
const soft = (b, sigma) => sharp(b, raw).blur(sigma).toColourspace('b-w').raw().toBuffer()
for (const v of ['front', 'back']) {
  const load = (name) => sharp(`.art/out8/${name}.jpeg`).greyscale().resize({ height: H, kernel: 'lanczos3' })
    .extract({ left: Math.round((H * 1512) / 2688 / 2 - W / 2), top: 0, width: W, height: H }).toColourspace('b-w').raw().toBuffer()
  const art = await load(v), hands = await load(`${v}-hands`)
  // The back hands were painted once more as a close-up: two 400 x 800 windows side by side
  if (v === 'back') {
    const close = await sharp('.art/out8/back-close.jpeg').greyscale().resize(800, 800, { kernel: 'lanczos3' }).toColourspace('b-w').raw().toBuffer()
    ;[230, 1400].forEach((x0, n) => { for (let y = 0; y < 800; y++) close.copy(hands, (1880 + y) * W + x0, y * 800 + n * 400, y * 800 + n * 400 + 400) })
  }
  // From just above the wrist bands down; the body stays as it was
  const { left, right, band, thumb } = HAND[v], isThumb = new Uint8Array(N)
  if (thumb.length) for (let y = 2100; y < 2450; y++) for (let x = 1380; x < 1480; x++) if (inside(thumb, x, y)) isThumb[y * W + x] = 255
  const onThumb = await soft(Buffer.from(isThumb), 2)
  const bandTop = (x) => { const b = band[x < W / 2 ? 0 : 1]; return b[1] + ((x - b[0]) * (b[3] - b[1])) / (b[2] - b[0]) }
  const part = (x, y) => Math.min(1, Math.max(0, ((y < 2150 ? 592 : y < 2300 ? 586 : left) - x) / 6, (x - right) / 6))
  for (let y = 1900; y < 2620; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, k = Math.max(Math.min(1, Math.max(0, (y - bandTop(x) + (x < W / 2 ? 110 : 34)) / (x < W / 2 ? 50 : 16))) * part(x, y), onThumb[i] / 255)
    if (k) art[i] = Math.round(art[i] * (1 - k) + hands[i] * k)
  }
  const old = await sharp(`${A}/${v}-shape6.png`).extractChannel(0).raw().toBuffer()
  const near = await soft(old, 14)
  // The new hands have another outline than the old ones, so only the picture counts there
  for (let y = 1970; y < 2620; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x
    if (isThumb[i]) near[i] = 255
    else if (part(x, y) === 1 && y > bandTop(x) - (x < W / 2 ? 60 : 18)) near[i] = 100
  }
  // Flood the black background from the corner; it may not enter the core of the old figure
  const flat = await soft(art, 1.6), bg = new Uint8Array(N), q = new Int32Array(N)
  let n = 0
  const add = (i) => { if (!bg[i] && (near[i] < 12 || (near[i] < 215 && flat[i] < 26))) { bg[i] = 1; q[n++] = i } }
  add(0)
  for (let i = 0; i < N; i++) if (near[i] < 3) add(i)
  for (let k = 0; k < n; k++) {
    const i = q[k], x = i % W
    if (x) add(i - 1)
    if (x < W - 1) add(i + 1)
    if (i >= W) add(i - W)
    if (i < N - W) add(i + W)
  }
  const hard = Buffer.from(bg.map((b) => (b ? 0 : 255)))
  const shape = (await soft(hard, 2.2)).map((k) => Math.min(255, Math.max(0, (k - 110) * 2.2)))
  // Ids: grow each muscle into rim pixels that were outside the old figure
  const id = await sharp(`${A}/${v}-id6.png`).ensureAlpha().raw().toBuffer()
  let edge = []
  const inNew = (i) => shape[i] > 100 && old[i] < 128 && id[i * 4] === 0
  for (let i = W; i < N - W; i++) if (id[i * 4] && (inNew(i - 1) || inNew(i + 1) || inNew(i - W) || inNew(i + W))) edge.push(i)
  for (let step = 0; step < 26 && edge.length; step++) {
    const next = []
    for (const i of edge) for (const j of [i - 1, i + 1, i - W, i + W]) if (inNew(j)) { id.copy(id, j * 4, i * 4, i * 4 + 4); next.push(j) }
    edge = next
  }
  // Hands are plain skin: no muscle below the upper edge of the wrist bands, none on the thumb
  for (let y = 1950; y < 2620; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, below = (x < 592 || x > 1460) && y > bandTop(x)
    if ((below && id[i * 4] >= 11 && id[i * 4] <= 13) || isThumb[i] || (y > 2070 && part(x, y) === 1)) id.fill(0, i * 4, i * 4 + 3)
  }
  for (let i = 0; i < N; i++) if (shape[i] < 60) id.fill(0, i * 4, i * 4 + 3)
  await sharp(art, raw).png().toFile(`${A}/${v}-comp7.png`)
  await sharp(Buffer.from(shape), raw).png().toFile(`${A}/${v}-shape7.png`)
  await sharp(id, { raw: { width: W, height: H, channels: 4 } }).png().toFile(`${A}/${v}-id7.png`)
}
