// Second round: parts cut from the blended plate, for redrawing hands and abs and filling missing parts.
import sharp from 'sharp'
import fs from 'node:fs'
const k = 4320 / 1500
// x, y, w, h on a 1500 px high plate. `free` parts may change the outline.
const PARTS = {
  'back-2-traps-shoulders': ['back', 145, 205, 470, 352],
  'back-5-arm-right': ['back', 400, 350, 350, 467],
  'front-3-abs': ['front', 190, 400, 220, 390],
  'front-8-hand-left': ['front', 40, 690, 170, 227, 'free'],
  'front-9-hand-right': ['front', 465, 680, 170, 227, 'free'],
  'back-8-hand-left': ['back', 40, 690, 170, 227, 'free'],
  'back-9-hand-right': ['back', 465, 680, 170, 227, 'free'],
}
const meta = {}
for (const [n, [view, x, y, w, h, free]] of Object.entries(PARTS)) {
  const r = { left: Math.round(x * k), top: Math.round(y * k), width: Math.round(w * k), height: Math.round(h * k) }
  r.width = Math.min(r.width, 2160 - r.left)
  meta[n] = { view, ...r, free: !!free }
  await sharp(`.art/work/${view}-comp.png`).extract(r).png().toFile(`.art/in2/${n}.png`)
}
fs.writeFileSync('.art/work/crops2.json', JSON.stringify(meta))
