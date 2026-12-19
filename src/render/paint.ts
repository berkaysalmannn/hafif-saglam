import * as THREE from 'three'

/**
 * Paints an anatomy plate from the render buffers: one smooth region per muscle, inked borders,
 * a lit belly that darkens toward the edges, and fibre strokes that start at the ends.
 * Works on labels rather than raw shading, so mesh noise never reaches the image.
 */
/** Added to a muscle id on the body's left half, so both halves get their own border. */
const LEFT = 40
const LABEL = { base: 100, tendon: 101, bone: 102, head: 103 }

export interface PlateInput {
  w: number
  h: number
  /** Supersampled shading downscaled to w x h; alpha is the silhouette. */
  shaded: ImageData
  /** View normal (RG) and depth (B). */
  normDepth: ImageData
  /** R = tendon, G = bone, B = head. */
  kinds: ImageData
  /** Fibre streaks (R, B) and fascia field (G); on the head: ink, light, temporalis. */
  detail: ImageData
  /** Surface muscle id in R; rewritten with the smoothed regions. */
  ids: ImageData
  /** 1 where the surface belongs to the body's left half. */
  side: Uint8Array
  index: Record<string, number>
  /** Body space to pixels for a point on the trunk. */
  project: (x: number, y: number, z: number) => [number, number]
  view: 'front' | 'back'
}

const ss = THREE.MathUtils.smoothstep
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

const TONE: Record<string, number> = {
  chest_upper: 0.9, chest_mid: 0.86, chest_lower: 0.84, abs: 0.86, obliques: 0.84, serratus: 0.92,
  front_delts: 1.06, side_delts: 0.94, rear_delts: 1.0, biceps: 1.12, triceps: 1.02, brachialis: 0.84,
  brachioradialis: 1.08, forearm_flexors: 1.04, forearm_extensors: 0.96, quads: 1.14, adductors: 0.78,
  hamstrings: 1.0, gastrocnemius: 1.04, soleus: 0.82, lats: 0.88, upper_traps: 1.0, mid_traps: 0.95,
  lower_traps: 0.92, glute_max: 1.0, glute_med: 0.86, neck: 1.12,
}

/**
 * Heads the model merges into one mesh, drawn as lines inside it. Points are [v, u]: v runs from the
 * top of the muscle to its bottom, u from its inner to its outer visible edge.
 */
const HEADS: { id: string; view: 'front' | 'back'; lines: [number, number][][] }[] = [
  {
    id: 'quads',
    view: 'front',
    lines: [
      [[0.3, 0.02], [0.45, 0.14], [0.6, 0.27], [0.72, 0.36], [0.82, 0.4]],
      [[0.08, 0.86], [0.3, 0.78], [0.5, 0.74], [0.68, 0.7], [0.82, 0.62]],
    ],
  },
  { id: 'gastrocnemius', view: 'back', lines: [[[0.02, 0.5], [0.4, 0.52], [0.75, 0.53], [0.97, 0.5]]] },
  { id: 'hamstrings', view: 'back', lines: [[[0.04, 0.42], [0.4, 0.5], [0.75, 0.56], [1, 0.56]]] },
]
const PATELLA = { v: 0.885, rv: 0.05, u: 0.5, ru: 0.3 }

function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(w * h)
  const out = new Float32Array(w * h)
  const k = 1 / (2 * r + 1)
  for (let y = 0; y < h; y++) {
    const o = y * w
    let sum = 0
    for (let x = 0; x <= Math.min(r, w - 1); x++) sum += src[o + x]
    for (let x = 0; x < w; x++) {
      tmp[o + x] = sum * k
      if (x + r + 1 < w) sum += src[o + x + r + 1]
      if (x - r >= 0) sum -= src[o + x - r]
    }
  }
  const col = new Float64Array(w)
  for (let y = 0; y <= Math.min(r, h - 1); y++) for (let x = 0; x < w; x++) col[x] += tmp[y * w + x]
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) out[y * w + x] = Math.max(0, col[x] * k)
    if (y + r + 1 < h) for (let x = 0; x < w; x++) col[x] += tmp[(y + r + 1) * w + x]
    if (y - r >= 0) for (let x = 0; x < w; x++) col[x] -= tmp[(y - r) * w + x]
  }
  return out
}
const blur2 = (s: Float32Array, w: number, h: number, r: number) => boxBlur(boxBlur(s, w, h, r), w, h, r)

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
function noise(x: number, y: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = (x - ix) ** 2 * (3 - 2 * (x - ix))
  const fy = (y - iy) ** 2 * (3 - 2 * (y - iy))
  const a = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * fx
  const b = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * fx
  return a + (b - a) * fy
}

/** Gives small isolated patches to the region that surrounds them. */
function dropSpecks(label: Uint8Array, w: number, h: number, minArea: number) {
  const n = w * h
  const comp = new Int32Array(n).fill(-1)
  const stack = new Int32Array(n)
  const areas: number[] = []
  const biggest = new Map<number, number>()
  for (let s = 0; s < n; s++) {
    if (!label[s] || comp[s] >= 0) continue
    const c = areas.length
    const l = label[s]
    let top = 0
    let area = 0
    stack[top++] = s
    comp[s] = c
    while (top) {
      const i = stack[--top]
      area++
      const x = i % w
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j >= 0 && j < n && comp[j] < 0 && label[j] === l) {
          comp[j] = c
          stack[top++] = j
        }
      }
    }
    areas.push(area)
    biggest.set(l, Math.max(biggest.get(l) ?? 0, area))
  }
  const todo: number[] = []
  for (let i = 0; i < n; i++) {
    if (label[i] && areas[comp[i]] < minArea && (label[i] >= 100 || areas[comp[i]] < biggest.get(label[i])!)) todo.push(i)
  }
  const open = new Uint8Array(n)
  for (const i of todo) open[i] = 1
  let left = todo
  for (let pass = 0; pass < 400 && left.length; pass++) {
    const next: number[] = []
    const set: [number, number][] = []
    for (const i of left) {
      const j = [i - 1, i + 1, i - w, i + w].find((k) => k >= 0 && k < n && !open[k] && label[k] > 0)
      if (j === undefined) next.push(i)
      else set.push([i, label[j]])
    }
    if (!set.length) break
    for (const [i, l] of set) {
      label[i] = l
      open[i] = 0
    }
    left = next
  }
}

export function paintPlate(p: PlateInput): ImageData {
  const { w, h, index } = p
  const n = w * h
  const S = w / 1200
  const px = (v: number) => Math.max(1, Math.round(v * S))
  const alpha = p.shaded.data
  const nd = p.normDepth.data
  const kd = p.kinds.data
  const det = p.detail.data
  const idOf = (l: number) => (l > LEFT && l < 100 ? l - LEFT : l)
  const isFlank = (l: number) => idOf(l) === index.obliques || idOf(l) === index.serratus
  const TRAP = index.upper_traps
  const centre = p.project(0, 1.5, -0.04)[0]
  const x0 = (i: number) => (p.view === 'front' ? i % w > centre : i % w < centre)

  // 1. Labels.
  const label = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const o = i * 4
    if (alpha[o + 3] < 110) continue
    const id = p.ids.data[o]
    const napeB = det[o + 2]
    label[i] = id > 0 ? id + p.side[i] * LEFT : kd[o + 2] > 128 && napeB > 190 ? TRAP + (x0(i) ? LEFT : 0) : kd[o + 2] > 128 ? LABEL.head : kd[o + 1] > 128 ? LABEL.bone : kd[o] > 128 ? LABEL.tendon : LABEL.base
  }

  // Some meshes are ribbons with gaps: close each group into one sheet.
  const close = (member: (l: number) => boolean, r: number, level: number, over: (l: number) => boolean) => {
    const m = Float32Array.from(label, (l) => (member(l) ? 1 : 0))
    const b = blur2(m, w, h, r)
    const near = new Uint8Array(n)
    for (let y = 0; y < h; y++) {
      let last = 0
      for (let x = 0; x < w; x++) { const i = y * w + x; if (m[i]) last = label[i]; near[i] = last }
      last = 0
      for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (m[i]) last = label[i]; else if (!near[i]) near[i] = last }
    }
    for (let i = 0; i < n; i++) if (!m[i] && label[i] && b[i] > level && over(label[i]) && near[i]) label[i] = near[i]
  }
  close(isFlank, px(9), 0.42, (l) => l !== LABEL.head)
  close((l) => idOf(l) === index.abs, px(7), 0.4, (l) => l >= 100)
  close((l) => l === LABEL.head, px(8), 0.5, (l) => l >= 100)
  dropSpecks(label, w, h, 1500 * S * S)

  // 2. Smooth regions: blur each mask, keep the strongest. best - second gives a border distance.
  const best = new Float32Array(n)
  const second = new Float32Array(n)
  const region = new Uint8Array(n)
  const radius = (l: number) => (l >= 100 ? (l === LABEL.head ? px(2) : px(1.5)) : isFlank(l) ? px(9) : l % LEFT >= index.chest_upper && l % LEFT <= index.chest_lower ? px(6) : idOf(l) === index.abs ? px(5) : px(3.5))
  const labels = [...new Set(label)].filter((l) => l > 0)
  const boxes = new Map<number, [number, number, number, number]>()
  const bounds = (arr: Uint8Array) => {
    boxes.clear()
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const l = arr[y * w + x]
        if (!l) continue
        const b = boxes.get(l)
        if (!b) boxes.set(l, [x, y, x, y])
        else {
          if (x < b[0]) b[0] = x
          if (x > b[2]) b[2] = x
          if (y > b[3]) b[3] = y
        }
      }
  }
  const rect = (l: number, pad: number) => {
    const b = boxes.get(l)!
    const x0 = Math.max(0, b[0] - pad)
    const y0 = Math.max(0, b[1] - pad)
    return { x0, y0, bw: Math.min(w, b[2] + pad + 1) - x0, bh: Math.min(h, b[3] + pad + 1) - y0 }
  }
  bounds(label)
  for (const l of labels) {
    const r = radius(l)
    const { x0, y0, bw, bh } = rect(l, r * 2 + 1)
    const m = new Float32Array(bw * bh)
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (label[(y + y0) * w + x + x0] === l) m[y * bw + x] = 1
    const b = blur2(m, bw, bh, r)
    for (let y = 0; y < bh; y++)
      for (let x = 0; x < bw; x++) {
        const i = (y + y0) * w + x + x0
        if (!label[i]) continue
        const v = b[y * bw + x]
        if (v > best[i]) {
          second[i] = best[i]
          best[i] = v
          region[i] = l
        } else if (v > second[i]) second[i] = v
      }
  }

  // 3. Per region: how deep inside the muscle, and normals without mesh noise.
  const inner = new Float32Array(n)
  const nx = new Float32Array(n)
  const ny = new Float32Array(n)
  const occ = new Float32Array(n)
  bounds(region)
  for (const l of boxes.keys()) {
    const muscle = l < 100
    const rn = muscle ? (isFlank(l) ? px(14) : px(6)) : px(1)
    const ri = px(11)
    const { x0, y0, bw, bh } = rect(l, ri * 2 + 1)
    const chans = [0, 1, 2, 3].map(() => new Float32Array(bw * bh))
    for (let y = 0; y < bh; y++)
      for (let x = 0; x < bw; x++) {
        const i = (y + y0) * w + x + x0
        if (region[i] !== l) continue
        const j = y * bw + x
        const o = i * 4
        chans[0][j] = 1
        chans[1][j] = nd[o] / 127.5 - 1
        chans[2][j] = nd[o + 1] / 127.5 - 1
        chans[3][j] = (alpha[o] + alpha[o + 1] + alpha[o + 2]) / 765
      }
    const depth = blur2(chans[0], bw, bh, ri)
    const [m, a, b, c] = chans.map((ch) => blur2(ch, bw, bh, rn))
    for (let y = 0; y < bh; y++)
      for (let x = 0; x < bw; x++) {
        const i = (y + y0) * w + x + x0
        if (region[i] !== l) continue
        const j = y * bw + x
        const k = Math.max(1e-4, m[j])
        inner[i] = ss(depth[j], 0.42, 0.97)
        nx[i] = a[j] / k
        ny[i] = b[j] / k
        occ[i] = c[j] / k
      }
  }

  // Visible extent of the muscles that get drawn heads, per body side.
  const extents = new Map<number, { y0: number; y1: number; lo: Float32Array; hi: Float32Array; lines: [number, number][][] }>()
  for (const head of HEADS) {
    if (head.view !== p.view) continue
    for (const l of [index[head.id], index[head.id] + LEFT]) {
      const box = boxes.get(l)
      if (!box) continue
      const [, y0, , y1] = box
      const lo = new Float32Array(h)
      const hi = new Float32Array(h)
      for (let y = y0; y <= y1; y++) {
        let a = -1
        let b = -1
        for (let x = box[0]; x <= box[2]; x++) {
          if (region[y * w + x] !== l) continue
          if (a < 0) a = x
          b = x
        }
        lo[y] = a < 0 ? lo[y - 1] : a
        hi[y] = a < 0 ? hi[y - 1] : b
      }
      const soft = (arr: Float32Array) => {
        const r = px(16)
        const res = new Float32Array(h)
        for (let y = y0; y <= y1; y++) {
          let sum = 0
          let c = 0
          for (let k = Math.max(y0, y - r); k <= Math.min(y1, y + r); k++, c++) sum += arr[k]
          res[y] = sum / c
        }
        return res
      }
      extents.set(l, { y0, y1, lo: soft(lo), hi: soft(hi), lines: head.lines })
    }
  }

  // 4. Paint.
  const out = new ImageData(w, h)
  const L = new THREE.Vector3(0.5, 0.45, 0.74).normalize()
  const names = Object.fromEntries(Object.entries(index).map(([k, v]) => [v, k]))
  const perM = p.project(0, 1, 0)[1] - p.project(0, 2, 0)[1]
  const yTop = p.project(0, 2, 0)[1]
  for (let y = 0; y < h; y++) {
    const wy = 2 - (y - yTop) / perM
    const mid = p.project(0, wy, p.view === 'front' ? 0.12 : -0.08)[0]
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const o = i * 4
      if (alpha[o + 3] === 0) continue
      out.data[o + 3] = alpha[o + 3]
      const full = region[i] || label[i]
      if (!full) continue
      const l = idOf(full)
      const muscle = l < 100
      const nz = Math.sqrt(Math.max(0, 1 - nx[i] ** 2 - ny[i] ** 2))
      const lit = clamp01(nx[i] * L.x + ny[i] * L.y + nz * L.z)
      const ao = clamp01(occ[i] * 1.5)
      const t = inner[i]
      let v: number
      let ink = 0

      if (muscle) {
        let streak = det[o] / 255
        let fine = det[o + 2] / 255
        if (isFlank(l)) {
          // Flank: overlapping digitations running down toward the midline.
          const side = x > mid ? 1 : -1
          const u = ((x - mid) * side) / perM
          const bend = (noise(u * 14, wy * 9 + side * 7) - 0.5) * 0.02
          const along = u * 0.78 + wy * 0.62
          const across = wy * 0.78 - u * 0.62 + bend + u * u * 1.1
          const cell = across / 0.04
          const f = cell - Math.floor(cell)
          const line = Math.min(f, 1 - f) * 0.04 * perM
          const reach = ss(u, 0.07, 0.115)
          ink = (1 - ss(line, (0.6 + 1.5 * reach) * S, (1.6 + 2.2 * reach) * S)) * reach * 0.95
          streak = noise(along * 13, across * 210)
          fine = noise(along * 18 + 40, across * 480)
          v = (0.14 + 0.62 * lit ** 2.4) * (0.62 + 0.55 * Math.sin(Math.PI * f) * (0.4 + 0.6 * reach))
        } else {
          v = 0.11 + 0.66 * lit ** 2.6
        }
        if (l === TRAP && kd[o + 2] > 128) {
          streak = noise((x / perM) * 190, (y / perM) * 16)
          fine = noise((x / perM) * 420, (y / perM) * 22 + 9)
        }
        v *= (0.72 + 0.28 * ao) * (TONE[names[l]] ?? 1)
        v *= 0.4 + 0.6 * t
        v += 0.2 * ss(t, 0.6, 1) * ss(lit, 0.84, 1)
        v *= 1 + (streak - 0.5) * 0.62 + (fine - 0.5) * 0.34
        // Dark tapered strokes that enter from the ends of the muscle.
        ink = Math.max(ink, ss(fine * 0.55 + streak * 0.45, 0.56, 0.7) * ss(1 - t, 0.12, 0.75) * 0.8)
      } else if (l === LABEL.head) {
        const temporal = Math.min(1, det[o + 2] / 127)
        v = (0.1 + 0.72 * lit ** 2.8) * (0.62 + 0.38 * ao)
        v *= 1 - 0.42 * temporal
        ink = Math.max(det[o] / 255, 0.8 * (1 - ss(Math.abs(temporal - 0.5), 0.1, 0.42)) * (temporal > 0.04 ? 1 : 0))
        const eye = det[o + 1] / 255
        v += (0.88 - v) * eye * (1 - ink)
      } else if (l === LABEL.base) {
        v = (0.1 + 0.58 * lit ** 2) * (0.35 + 0.65 * ao)
      } else {
        v = (0.24 + 0.54 * lit ** 1.8) * (0.5 + 0.5 * ao)
      }

      const ext = extents.get(full)
      if (ext) {
        const width = Math.max(1, ext.hi[y] - ext.lo[y])
        const raw = (x - ext.lo[y]) / width
        const u = full > LEFT === (p.view === 'front') ? raw : 1 - raw
        const q = (y - ext.y0) / (ext.y1 - ext.y0)
        for (const line of ext.lines) {
          for (let k = 0; k + 1 < line.length; k++) {
            const [v0, u0] = line[k]
            const [v1, u1] = line[k + 1]
            if (q < v0 || q >= v1) continue
            const f = (q - v0) / (v1 - v0)
            const dist = Math.abs(u - (u0 + (u1 - u0) * f)) * width
            const ends = ss(q, line[0][0], line[0][0] + 0.1) * (1 - ss(q, line[line.length - 1][0] - 0.06, line[line.length - 1][0]))
            v *= 1 - 0.45 * (1 - ss(dist, 0, 13 * S)) * ends
            ink = Math.max(ink, (1 - ss(dist, (0.3 + ends) * S, (1.2 + 1.2 * ends) * S)) * (0.3 + 0.65 * ends))
          }
        }
        if (l === index.quads) {
          const e = Math.hypot((q - PATELLA.v) / PATELLA.rv, (u - PATELLA.u) / PATELLA.ru)
          const bone = 1 - ss(e, 0.94, 1.04)
          v += (0.3 + 0.5 * lit ** 1.5 - 0.1 * e - v) * bone
          ink *= 1 - bone
          ink = Math.max(ink, 0.7 * (1 - ss(Math.abs(e - 1), 0.03, 0.08)))
        }
      }

      // Pale fascia: abdominal grid, wrist and ankle straps. Drawn with its own ink outline.
      if (l !== LABEL.head) {
        let f = det[o + 1] / 255
        if (l === index.abs) f = Math.max(f, 1 - ss(t, 0.1, 0.62))
        const pale = ss(f, 0.46, 0.54)
        if (pale > 0) {
          v += (0.3 + 0.48 * lit ** 1.5 - v) * pale
          ink *= 1 - pale
        }
        ink = Math.max(ink, (1 - ss(Math.abs(f - 0.46), 0.05, 0.14)) * 0.9)
      }

      // Border ink with a hand-drawn, varying weight.
      const d = ((best[i] - second[i]) / Math.max(1e-4, best[i] + second[i])) * (radius(l) + 0.5)
      const weight = S * (0.75 + 1.5 * noise(x / (46 * S), y / (46 * S)))
      const strength = muscle || l === LABEL.head ? 0.96 : 0.6
      if (second[i] > 0.02) {
        const seam = l === index.abs && det[o + 1] > 100 ? 0 : 1
        ink = Math.max(ink, (1 - ss(d, weight * 0.6, weight * 0.6 + 1.1 * S)) * strength * seam)
      }
      // Overlaps within one tissue (leg over leg, finger over palm).
      if (x > 1 && y > 1 && x < w - 2 && y < h - 2) {
        const gz = Math.max(Math.abs(nd[o + 10] - nd[o - 6]), Math.abs(nd[(i + 2 * w) * 4 + 2] - nd[(i - 2 * w) * 4 + 2]))
        if (!isFlank(l)) ink = Math.max(ink, (muscle ? ss(gz, 10, 18) : ss(gz, 5, 11)) * 0.85)
      }

      const c = Math.round(clamp01(v) * (1 - ink * 0.94) * 255)
      out.data[o] = c * 0.975
      out.data[o + 1] = c * 0.99
      out.data[o + 2] = Math.min(255, c * 1.02)
    }
  }

  for (let i = 0; i < n; i++) p.ids.data[i * 4] = region[i] > 0 && region[i] < 100 ? idOf(region[i]) : 0
  return out
}
