// Third round: both legs cut out without the hands, knees moved up to a natural height, for a free redraw.
import sharp from 'sharp'
import fs from 'node:fs'
const W = 2160, H = 4320, A = '.art/work'
export const R = { left: 378, top: 1950, width: 1290, height: 2370 }
// target y -> source y: knee 3160 -> 3050, crotch and soles fixed
const Y = [[0, 0], [2250, 2250], [3050, 3160], [4236, 4236], [4320, 4320]]
const src = (y) => { for (let i = 1; i < Y.length; i++) if (y <= Y[i][0]) { const [a, b] = Y[i - 1], [c, d] = Y[i]; return b + ((d - b) * (y - a)) / (c - a) } return y }
if (process.argv[1].endsWith('legs-in.mjs')) {
  fs.mkdirSync('.art/in3', { recursive: true })
  fs.mkdirSync('.art/out3', { recursive: true })
  for (const v of ['front', 'back']) {
    const art = await sharp(`${A}/${v}-comp2.png`).extractChannel(0).raw().toBuffer()
    const al = await sharp(`${A}/${v}-shape2.png`).extractChannel(0).raw().toBuffer()
    const id = await sharp(`${A}/${v}-id2.png`).ensureAlpha().extractChannel(0).raw().toBuffer()
    // hands and forearms are everything connected to ids 11-13
    const hand = new Uint8Array(W * H)
    let q = []
    for (let i = 0; i < W * H; i++) if (id[i] >= 11 && id[i] <= 13) { hand[i] = 1; q.push(i) }
    for (let s = 0; s < 14; s++) { const n = []; for (const i of q) for (const j of [i - 1, i + 1, i - W, i + W]) if (!hand[j] && !id[j]) { hand[j] = 1; n.push(j) } q = n }
    const o = Buffer.alloc(R.width * R.height)
    for (let y = 0; y < R.height; y++) {
      const sy = Math.min(H - 2, src(y + R.top)), a = sy | 0, f = sy - a
      for (let x = 0; x < R.width; x++) {
        const p = a * W + x + R.left, g = (i) => (hand[i] ? 0 : (art[i] * al[i]) / 255)
        o[y * R.width + x] = g(p) * (1 - f) + g(p + W) * f
      }
    }
    await sharp(o, { raw: { width: R.width, height: R.height, channels: 1 } }).png().toFile(`.art/in3/${v}-legs.png`)
  }
}
