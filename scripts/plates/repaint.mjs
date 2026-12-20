// Stage 7: the whole figure repainted in one calm style (art8). It was painted over our own plate, so outline and
// muscle ids of stage 6 still fit; only the rim is taken from the new picture.
import sharp from 'sharp'
const A = '.art/work', W = 2160, H = 4320, N = W * H
const raw = { raw: { width: W, height: H, channels: 1 } }
const soft = (b, sigma) => sharp(b, raw).blur(sigma).toColourspace('b-w').raw().toBuffer()
for (const v of ['front', 'back']) {
  const art = await sharp(`.art/out8/${v}.jpeg`).greyscale().resize({ height: H, kernel: 'lanczos3' })
    .extract({ left: Math.round((H * 1512) / 2688 / 2 - W / 2), top: 0, width: W, height: H }).toColourspace('b-w').raw().toBuffer()
  const old = await sharp(`${A}/${v}-shape6.png`).extractChannel(0).raw().toBuffer()
  const near = await soft(old, 14)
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
  // Hands are plain skin now: no muscle below the upper edge of the wrist bands
  for (let y = 1950; y < 2600; y++) for (let x = 0; x < W; x++) {
    const top = x < 580 ? 2084 - (x - 359) * 0.4 : x > 1460 ? 2009 + (x - 1493) * 0.42 : H
    const o = (y * W + x) * 4
    if (y > top && id[o] >= 11 && id[o] <= 13) id.fill(0, o, o + 3)
  }
  for (let i = 0; i < N; i++) if (shape[i] < 60) id.fill(0, i * 4, i * 4 + 3)
  await sharp(art, raw).png().toFile(`${A}/${v}-comp7.png`)
  await sharp(Buffer.from(shape), raw).png().toFile(`${A}/${v}-shape7.png`)
  await sharp(id, { raw: { width: W, height: H, channels: 4 } }).png().toFile(`${A}/${v}-id7.png`)
}
