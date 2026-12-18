/**
 * Dev-only tool (open /render.html on the dev server): renders the anatomy model
 * once, front and back, into high-resolution illustrated greyscale maps plus
 * pixel-aligned muscle-id maps, and saves them into public/maps.
 *
 * Outputs per view (front, back) and size (lg 1200x2400, sm 480x960):
 *   <view>-<size>.webp     high-contrast anatomy illustration on transparent background
 *   <view>-<size>-id.png   R = visible muscle index (1-based in MUSCLES), G = deep muscle index
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { N8AOPass } from 'n8ao'
import { MUSCLES } from '../lib/muscles'
import { RENDER_MODE, applyMuscleLook, principalAxis, type MuscleLook } from './muscleShader'
import { headClipPlane, napeClipPlane, sculptHead } from './head'

const SIZES = { xl: [2160, 4320], lg: [1200, 2400], sm: [480, 960] } as const
const SS = 1.25 // 2700x5400 supersampled shaded + normal/depth render
/** Clean, readable plates: fibre texture is only a hint, muscle borders carry the drawing. */
const FIBRE_SCALE = 0.08
const FIBRE_INK_SCALE = 0
// Ortho frame relative to the camera at y = 0.87 (body spans y -0.03..1.77).
const FRAME = { left: -0.45, right: 0.45, top: 0.9, bottom: -0.9 }
const BODY_SCALE = new THREE.Vector3(1.07, 1, 1.07)
/**
 * The model's right half (x < 0) is the clean one. It is mirrored as geometry
 * onto x > 0, so the figure can be drawn from any angle, not only head-on.
 */
const KEEP_RIGHT = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0.0004)
const KEEP_MIRROR = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0.0004)
/** Camera yaw per view: turned so the figure's right side leads, as in a 3/4 plate. */
const YAW = { front: THREE.MathUtils.degToRad(-24), back: Math.PI + THREE.MathUtils.degToRad(24) }

/** World-space, float, X-mirrored copy of a mesh's geometry (winding flipped). */
function mirroredGeometry(mesh: THREE.Mesh): THREE.BufferGeometry {
  const src = mesh.geometry
  const m = new THREE.Matrix4().makeScale(-1, 1, 1).multiply(mesh.matrixWorld)
  const nm = new THREE.Matrix3().getNormalMatrix(m)
  const pos = src.getAttribute('position')
  const nor = src.getAttribute('normal')
  const p = new Float32Array(pos.count * 3)
  const n = new Float32Array(pos.count * 3)
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(m).toArray(p, i * 3)
    if (nor) v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize().toArray(n, i * 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(p, 3))
  if (nor) g.setAttribute('normal', new THREE.BufferAttribute(n, 3))
  const idx = src.getIndex()
  const count = idx ? idx.count : pos.count
  const out = new Uint32Array(count)
  for (let i = 0; i < count; i += 3) {
    const a = idx ? idx.getX(i) : i
    const b = idx ? idx.getX(i + 1) : i + 1
    const c = idx ? idx.getX(i + 2) : i + 2
    out[i] = a
    out[i + 1] = c
    out[i + 2] = b
  }
  g.setIndex(new THREE.BufferAttribute(out, 1))
  if (!nor) g.computeVertexNormals()
  return g
}

type Kind = 'muscle' | 'base_muscle' | 'tendon' | 'bone' | 'head'

const INFLATE: Record<string, number> = {
  chest_upper: 0.015, chest_mid: 0.019, chest_lower: 0.015,
  front_delts: 0.016, side_delts: 0.019, rear_delts: 0.015,
  biceps: 0.016, triceps: 0.016, brachialis: 0.009, brachioradialis: 0.009,
  forearm_flexors: 0.007, forearm_extensors: 0.007,
  lats: 0.015, upper_traps: 0.016, mid_traps: 0.012, lower_traps: 0.013, teres_major: 0.011,
  quads: 0.018, hamstrings: 0.015, adductors: 0.01, glute_max: 0.016, glute_med: 0.011,
  gastrocnemius: 0.015, soleus: 0.01, abs: 0.008, obliques: 0.012, serratus: 0.012, neck: 0.005,
}

/**
 * Deep muscles hidden during the superficial render so they never poke
 * jaggedly through obliques/serratus or mid-back. They are still rendered
 * into the G-channel deep-muscle ID pass. (rotator_cuff stays visible on back
 * because infraspinatus/teres minor are anatomically superficial there.)
 */
const HIDE_ON_SURFACE = new Set(['deep_core', 'rhomboids'])

interface FibreSpec {
  axis?: [number, number, number]
  fanOrigin?: [number, number, number]
  fanRef?: [number, number, number]
  fanFreq?: number
  fibre?: number
  fibreInk?: number
}

/** Anatomical fibre directions & radiating fan origins (mirrored +X world space). */
const FIBRE_SPEC: Record<string, FibreSpec> = {
  chest_upper: { fanOrigin: [0.24, 1.36, 0.05], fanRef: [-0.95, 0.15, 0.25], fanFreq: 52, fibre: 1.5, fibreInk: 0.62 },
  chest_mid: { fanOrigin: [0.24, 1.35, 0.06], fanRef: [-0.96, -0.1, 0.25], fanFreq: 56, fibre: 1.55, fibreInk: 0.64 },
  chest_lower: { fanOrigin: [0.24, 1.34, 0.06], fanRef: [-0.9, -0.35, 0.25], fanFreq: 52, fibre: 1.5, fibreInk: 0.62 },
  front_delts: { fanOrigin: [0.24, 1.23, 0.03], fanRef: [-0.2, 0.96, 0.15], fanFreq: 48, fibre: 1.45, fibreInk: 0.58 },
  side_delts: { fanOrigin: [0.25, 1.23, 0.01], fanRef: [-0.15, 0.98, 0.05], fanFreq: 50, fibre: 1.45, fibreInk: 0.58 },
  rear_delts: { fanOrigin: [0.24, 1.23, -0.02], fanRef: [-0.25, 0.94, -0.2], fanFreq: 50, fibre: 1.45, fibreInk: 0.58 },
  upper_traps: { fanOrigin: [0.21, 1.43, -0.01], fanRef: [-0.78, 0.6, -0.12], fanFreq: 44, fibre: 1.35, fibreInk: 0.55 },
  mid_traps: { fanOrigin: [0.2, 1.41, -0.03], fanRef: [-0.98, 0.05, -0.15], fanFreq: 48, fibre: 1.4, fibreInk: 0.58 },
  lower_traps: { fanOrigin: [0.19, 1.39, -0.04], fanRef: [-0.58, -0.8, -0.15], fanFreq: 48, fibre: 1.4, fibreInk: 0.58 },
  lats: { fanOrigin: [0.23, 1.32, -0.02], fanRef: [-0.62, -0.76, -0.15], fanFreq: 52, fibre: 1.45, fibreInk: 0.60 },
  teres_major: { fanOrigin: [0.23, 1.33, -0.02], fanRef: [-0.88, -0.4, -0.2], fanFreq: 46, fibre: 1.35, fibreInk: 0.54 },
  rotator_cuff: { fanOrigin: [0.23, 1.35, -0.03], fanRef: [-0.92, -0.25, -0.25], fanFreq: 48, fibre: 1.35, fibreInk: 0.54 },
  glute_max: { fanOrigin: [0.19, 0.79, -0.02], fanRef: [-0.84, 0.52, -0.15], fanFreq: 52, fibre: 1.45, fibreInk: 0.62 },
  glute_med: { fanOrigin: [0.18, 0.82, 0.01], fanRef: [-0.35, 0.92, 0.1], fanFreq: 46, fibre: 1.35, fibreInk: 0.54 },
  abs: { axis: [0, 1, 0], fibre: 1.0, fibreInk: 0.42 },
  obliques: { axis: [0.58, -0.8, 0.14], fibre: 0.9, fibreInk: 0.48 },
  serratus: { axis: [0.88, -0.4, 0.25], fibre: 0.9, fibreInk: 0.48 },
  neck: { axis: [-0.28, 0.94, 0.2], fibre: 1.25, fibreInk: 0.50 },
  lower_back: { axis: [0.08, 0.99, 0], fibre: 1.25, fibreInk: 0.50 },
}

const INDEX: Record<string, number> = Object.fromEntries(MUSCLES.map((m, i) => [m.id, i + 1]))
const DEEP = new Set(MUSCLES.filter((m) => m.deep).map((m) => m.id))

function classify(obj: THREE.Object3D): { kind: Kind; id: string | null } {
  for (let o: THREE.Object3D | null = obj; o; o = o.parent) {
    if (INDEX[o.name]) return { kind: 'muscle', id: o.name }
    if (o.name === 'base_muscle') return { kind: 'base_muscle', id: null }
    if (o.name === 'base_tendon') return { kind: 'tendon', id: null }
    if (o.name === 'base_bone') return { kind: 'bone', id: null }
  }
  return { kind: 'base_muscle', id: null }
}

/** Small stable lightness offset per muscle so neighbouring bellies read apart. */
function tone(id: string | null): number {
  if (!id) return 0
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return ((h % 1000) / 1000 - 0.5) * 0.055
}

const log = (msg: string) => {
  const el = document.getElementById('log')!
  el.textContent += msg + '\n'
}

interface Part {
  mesh: THREE.Mesh
  mat: THREE.MeshPhysicalMaterial
  kind: Kind
  id: string | null
}

async function build() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.loadAsync('/models/muscles.glb')
  const body = new THREE.Group()
  body.scale.copy(BODY_SCALE)
  body.add(gltf.scene)
  body.updateMatrixWorld(true)

  const headClip = headClipPlane()
  const napeClip = napeClipPlane()
  const parts: Part[] = []

  const make = (kind: Kind, id: string | null, geo: THREE.BufferGeometry, worldMatrix: THREE.Matrix4, ws: number) => {
    const isMuscle = kind === 'muscle' || kind === 'base_muscle'
    const mat = new THREE.MeshPhysicalMaterial({
      roughness: kind === 'bone' ? 0.55 : kind === 'tendon' ? 0.5 : kind === 'head' ? 0.55 : 0.58,
      clearcoat: isMuscle ? 0.06 : kind === 'head' ? 0.08 : 0.04,
      clearcoatRoughness: 0.36,
      sheen: kind === 'tendon' ? 0.72 : 0.2,
      sheenRoughness: 0.42,
    })

    // Rich dark charcoal-grey muscle bellies contrasting against luminous white tendons & bones.
    const c = new THREE.Color('#42474d')
    if (kind === 'base_muscle') c.set('#3d4248')
    if (kind === 'tendon') c.set('#a9adb1')
    if (kind === 'bone') c.set('#9c9e9b')
    if (kind === 'head') c.set('#7a8086')
    c.offsetHSL(0, 0, tone(id))
    mat.color.copy(c)

    if (kind !== 'muscle' && kind !== 'head') {
      mat.clippingPlanes = [headClip]
      mat.polygonOffset = true
      mat.polygonOffsetFactor = 2
      mat.polygonOffsetUnits = 2
    } else if (id === 'upper_traps') {
      // Clip the uppermost 1.5 cm hidden inside the skull so the nape transition is silky smooth.
      mat.clippingPlanes = [napeClip]
    }

    const spec = id ? FIBRE_SPEC[id] : undefined
    const axis = spec?.axis
      ? new THREE.Vector3(...spec.axis).normalize()
      : isMuscle
        ? principalAxis(geo, worldMatrix)
        : new THREE.Vector3(0, 1, 0)

    const look: MuscleLook = {
      inflate: kind === 'muscle' ? (INFLATE[id!] ?? 0.006) : kind === 'base_muscle' ? 0.002 : 0,
      axis,
      fanOrigin: spec?.fanOrigin ? new THREE.Vector3(...spec.fanOrigin) : undefined,
      fanRef: spec?.fanRef ? new THREE.Vector3(...spec.fanRef) : undefined,
      fanFreq: spec?.fanFreq,
      fibre: (kind === 'muscle' ? (spec?.fibre ?? 1.45) : kind === 'base_muscle' ? 0.85 : 0) * FIBRE_SCALE,
      fibreInk: (kind === 'muscle' ? (spec?.fibreInk ?? 0.56) : kind === 'base_muscle' ? 0.32 : 0) * FIBRE_INK_SCALE,
      edge: kind === 'muscle' ? 0.10 : kind === 'base_muscle' ? 0.14 : kind === 'head' ? 0.18 : 0.48,
      isHead: kind === 'head',
      isAbs: id === 'abs',
      bodyAccents: kind !== 'head',
    }
    applyMuscleLook(mat, look, ws)
    return mat
  }

  const meshes: THREE.Mesh[] = []
  body.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh)
  })
  const mirrorRoot = new THREE.Group()
  for (const mesh of meshes) {
    const { kind, id } = classify(mesh)
    const ws = mesh.getWorldScale(new THREE.Vector3()).y || 1
    const mat = make(kind, id, mesh.geometry, mesh.matrixWorld, ws)
    mat.clippingPlanes = [...(mat.clippingPlanes ?? []), KEEP_RIGHT]
    mesh.material = mat
    parts.push({ mesh, mat, kind, id })

    const geo = mirroredGeometry(mesh)
    const mmat = make(kind, id, geo, new THREE.Matrix4(), 1)
    mmat.clippingPlanes = [...(mmat.clippingPlanes ?? []), KEEP_MIRROR]
    const twin = new THREE.Mesh(geo, mmat)
    twin.name = mesh.name
    mirrorRoot.add(twin)
    parts.push({ mesh: twin, mat: mmat, kind, id })
  }

  const headGeo = sculptHead()
  const headMat = make('head', null, headGeo, new THREE.Matrix4(), 1)
  const head = new THREE.Mesh(headGeo, headMat)
  body.add(head)
  parts.push({ mesh: head, mat: headMat, kind: 'head', id: null })
  const root = new THREE.Group()
  root.add(body, mirrorRoot)
  return { body: root, parts }
}

function setFlat(parts: Part[], color: (p: Part) => [number, number, number]) {
  for (const p of parts) {
    const [r, g, b] = color(p)
    ;(p.mat.userData.flatColor as { value: THREE.Vector3 }).value.set(r, g, b)
  }
}

/** Box sum over a square of radius r, via an integral image. */
function boxSum(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const I = new Float64Array((w + 1) * (h + 1))
  for (let y = 0; y < h; y++) {
    let row = 0
    for (let x = 0; x < w; x++) {
      row += src[y * w + x]
      I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row
    }
  }
  const out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r)
    const y1 = Math.min(h, y + r + 1)
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r)
      const x1 = Math.min(w, x + r + 1)
      out[y * w + x] = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]
    }
  }
  return out
}

/**
 * Close small gaps in stringy/thin muscles (obliques, serratus, lower_traps),
 * smooth micro-gap artifacts in both shaded & normal-depth buffers on the
 * stringy obliques/serratus ribbons, and smooth tiny staircased teeth along
 * muscle boundaries so hit-testing and visual ink lines stay pixel-aligned.
 */
function cleanStringyAndBorders(shaded: ImageData, normDepth: ImageData, ids: ImageData, lw: number, lh: number) {
  const groups = [
    { ids: new Set([INDEX.obliques, INDEX.serratus]), r: 10, blur: 11, smoothNorm: true, blendSelf: 0.92 },
    { ids: new Set([INDEX.lower_traps]), r: 5, blur: 4, smoothNorm: false, blendSelf: 0.35 },
  ]
  const n = lw * lh
  const sw = shaded.width
  const sh = shaded.height
  const lwOf = (x: number) => Math.min(lw - 1, Math.floor((x * lw) / sw))
  const lhOf = (y: number) => Math.min(lh - 1, Math.floor((y * lh) / sh))

  for (const grp of groups) {
    const m = new Float32Array(n)
    for (let i = 0; i < n; i++) m[i] = grp.ids.has(ids.data[i * 4]) ? 1 : 0
    const dil = boxSum(m, lw, lh, grp.r)
    const inv = new Float32Array(n)
    for (let i = 0; i < n; i++) inv[i] = dil[i] > 0 ? 0 : 1
    const ero = boxSum(inv, lw, lh, grp.r)
    const closed = new Uint8Array(n)
    for (let i = 0; i < n; i++) closed[i] = ero[i] === 0 ? 1 : 0

    for (let y = 0; y < lh; y++) {
      for (let x = 0; x < lw; x++) {
        const i = y * lw + x
        if (!closed[i] || m[i] === 1) continue
        const cur = ids.data[i * 4]
        if (cur !== 0 && !grp.ids.has(cur)) {
          closed[i] = 0
          continue
        }
        let best = 0
        for (let rad = 1; rad <= grp.r * 2 && !best; rad++) {
          for (const [dx, dy] of [[rad, 0], [-rad, 0], [0, rad], [0, -rad], [rad, rad], [-rad, -rad], [rad, -rad], [-rad, rad]]) {
            const xx = x + dx
            const yy = y + dy
            if (xx < 0 || yy < 0 || xx >= lw || yy >= lh) continue
            const v = ids.data[(yy * lw + xx) * 4]
            if (grp.ids.has(v)) {
              best = v
              break
            }
          }
        }
        if (best) ids.data[i * 4] = best
        else closed[i] = 0
      }
    }

    // Masked blur of the shaded render inside the stringy muscle region.
    const sn = sw * sh
    const inMask = new Float32Array(sn)
    const ch = [new Float32Array(sn), new Float32Array(sn), new Float32Array(sn)]
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const i = y * sw + x
        const li = lhOf(y) * lw + lwOf(x)
        if (m[li] === 1 && shaded.data[i * 4 + 3] > 200) {
          inMask[i] = 1
          for (let c = 0; c < 3; c++) ch[c][i] = shaded.data[i * 4 + c]
        }
      }
    }
    const br = Math.round(grp.blur * (sw / lw))
    const wsum = boxSum(inMask, sw, sh, br)
    const sums = ch.map((c) => boxSum(c, sw, sh, br))
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const i = y * sw + x
        const li = lhOf(y) * lw + lwOf(x)
        if (!closed[li] || wsum[i] < 1) continue
        const k = m[li] === 1 ? grp.blendSelf : 0.95
        for (let c = 0; c < 3; c++) {
          let avg = sums[c][i] / wsum[i]
          // Re-introduce crisp diagonal oblique/serratus illustration striations on smoothed area.
          if (grp.smoothNorm) {
            const isSerratus = ids.data[li * 4] === INDEX.serratus
            const sx = Math.abs(x - sw * 0.5)
            const phase = isSerratus ? (sx * 0.12 + y * 0.28) : (sx * 0.24 + y * 0.17)
            const stripe = 0.80 + 0.28 * Math.pow(0.5 + 0.5 * Math.sin(phase), 0.75)
            avg = Math.min(185, avg) * stripe
          }
          const v = shaded.data[i * 4 + c]
          shaded.data[i * 4 + c] = Math.max(0, Math.min(255, v + (avg - v) * k))
        }
        if (shaded.data[i * 4 + 3] > 20) shaded.data[i * 4 + 3] = 255
      }
    }

    // Also smooth normal+depth inside stringy obliques/serratus so micro-ribbon gaps never trigger black speckles.
    if (grp.smoothNorm) {
      const nm = new Float32Array(n)
      const nch = [new Float32Array(n), new Float32Array(n), new Float32Array(n)]
      for (let i = 0; i < n; i++) {
        if (closed[i]) {
          nm[i] = 1
          for (let c = 0; c < 3; c++) nch[c][i] = normDepth.data[i * 4 + c]
        }
      }
      const nw = boxSum(nm, lw, lh, 8)
      const nsums = nch.map((c) => boxSum(c, lw, lh, 8))
      for (let i = 0; i < n; i++) {
        if (!closed[i] || nw[i] < 1) continue
        for (let c = 0; c < 3; c++) {
          normDepth.data[i * 4 + c] = nsums[c][i] / nw[i]
        }
      }
    }
  }

  // Three passes of 5x5 majority smoothing on surface IDs to turn jagged triangle
  // intersections into smooth organic contours (pixel-aligned with visual lines).
  const src = new Uint8Array(n)
  const dst = new Uint8Array(n)
  for (let i = 0; i < n; i++) src[i] = ids.data[i * 4]
  const counts = new Uint8Array(64)

  for (let pass = 0; pass < 3; pass++) {
    dst.set(src)
    for (let y = 2; y < lh - 2; y++) {
      for (let x = 2; x < lw - 2; x++) {
        const i = y * lw + x
        const me = src[i]
        if (src[i - 1] === me && src[i + 1] === me && src[i - lw] === me && src[i + lw] === me) continue
        counts.fill(0)
        let bestId = me
        let bestCount = 0
        for (let dy = -2; dy <= 2; dy++) {
          const row = (y + dy) * lw
          for (let dx = -2; dx <= 2; dx++) {
            const v = src[row + x + dx]
            const c = ++counts[v]
            if (c > bestCount) {
              bestCount = c
              bestId = v
            }
          }
        }
        if (bestCount >= 13) dst[i] = bestId
      }
    }
    src.set(dst)
  }
  for (let i = 0; i < n; i++) ids.data[i * 4] = src[i]
}

/** Smooth S-curve contrast helper. */
function sCurve(v: number, contrast: number, mid: number): number {
  const c = Math.max(0, Math.min(1, v))
  if (c <= mid) return mid * Math.pow(c / mid, contrast)
  return 1 - (1 - mid) * Math.pow((1 - c) / (1 - mid), contrast)
}

/**
 * High-contrast painted anatomical illustration pass:
 * 1. Deep chiaroscuro greyscale grading per tissue (rich dark-to-silver muscle bellies,
 *    luminous white tendons/bones, sculpted classical head);
 * 2. Smooth anti-aliased pen-and-ink contours from 3D normal/depth creases + cleaned muscle borders;
 * 3. Subtle crisp inner rim separation + dark outer ink contour for `#08090a` dark theme.
 */
function stylize(
  img: ImageData,
  ids: ImageData,
  kindMap: ImageData,
  normDepth: ImageData,
  view: 'front' | 'back',
) {
  const { width: w, height: h, data } = img
  const n = w * h
  const nd = normDepth.data
  const kd = kindMap.data

  // 1. Precompute smooth anti-aliased muscle-boundary edge strength.
  const rawBorder = new Float32Array(n)
  const labelAt = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return -1
    const o = (y * w + x) * 4
    if (data[o + 3] < 110) return -1
    const id = ids.data[o]
    if (id > 0) return id
    if (kd[o + 2] > 128) return 103 // head
    if (kd[o + 1] > 128) return 102 // bone
    if (kd[o] > 128) return 101 // tendon
    return 100 // base_muscle
  }

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const o = i * 4
      if (data[o + 3] < 110) continue
      const self = labelAt(x, y)
      let diff = 0
      let softSeam = false
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nb = labelAt(x + dx, y + dy)
        if (nb !== self) {
          if (nb === -1) continue
          // Only selectable muscles get ink borders; tendon/bone/base seams stay soft.
          if (self >= 100 && nb >= 100) continue
          // Avoid artificial jagged outline along back head/neck junction (3D shadow + AO draws it).
          if (
            view === 'back' &&
            (self === 103 || nb === 103) &&
            (self === INDEX.upper_traps || nb === INDEX.upper_traps || self === INDEX.neck || nb === INDEX.neck)
          ) {
            continue
          }
          // Soften the scalloped abs/obliques and obliques/serratus mesh intersections.
          if (
            (self === INDEX.obliques && (nb === INDEX.abs || nb === INDEX.serratus)) ||
            (nb === INDEX.obliques && (self === INDEX.abs || self === INDEX.serratus))
          ) {
            softSeam = true
          }
          diff++
        }
      }
      if (diff > 0) rawBorder[i] = Math.min(1, diff * (softSeam ? 0.34 : 0.72))
    }
  }
  // Two-step box blur produces a clean, tapered, anti-aliased ink stroke (~2px).
  const smoothBorder1 = boxSum(rawBorder, w, h, 2)
  for (let i = 0; i < n; i++) smoothBorder1[i] /= 25
  const smoothBorder = boxSum(smoothBorder1, w, h, 2)
  for (let i = 0; i < n; i++) smoothBorder[i] /= 25

  // 2. Outer silhouette distance for crisp rim readability + outer ink contour.
  const alphaMask = new Float32Array(n)
  for (let i = 0; i < n; i++) alphaMask[i] = data[i * 4 + 3] / 255
  const blurAlpha1 = boxSum(alphaMask, w, h, 2)
  const blurAlpha3 = boxSum(alphaMask, w, h, 5)

  const out = new Uint8ClampedArray(data)

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const o = i * 4
      const a = data[o + 3]
      if (a === 0) continue

      const me = ids.data[o]
      const isTendon = kd[o] > 128
      const isBone = kd[o + 1] > 128
      const isHead = kd[o + 2] > 128

      let v = (data[o] * 0.299 + data[o + 1] * 0.587 + data[o + 2] * 0.114) / 255

      // --- High-contrast painted tonal grading per tissue ---
      if (isTendon || isBone) {
        // Luminous silvery-white tendons, aponeuroses, and bones.
        v = sCurve(Math.min(1, v * 1.05 + 0.06), 1.2, 0.5)
        v = 0.26 + v * 0.42
      } else if (isHead) {
        // Classical sculpted statue greyscale: crisp dark shadows, bright brow/crown highlights.
        v = sCurve(Math.min(1, v * 1.04), 1.65, 0.44)
        v = 0.04 + v * 0.85
      } else if (me > 0) {
        // High-contrast muscle bellies: deep charcoal shadows, rich midtones, bright crests.
        // Smoothly preserve 3D-lit white fascia/tendon accents (high luminance) as bright silver-white.
        const fasciaLift = THREE.MathUtils.smoothstep(v, 0.72, 0.95) * 0.5
        const muscleV = 0.03 + sCurve(Math.min(1, v * 1.08), 1.82, 0.42) * 0.77
        const fasciaV = 0.34 + sCurve(Math.min(1, v * 1.15 + 0.12), 1.30, 0.52) * 0.62
        v = muscleV + (fasciaV - muscleV) * fasciaLift
      } else {
        // Base muscle (hands, feet, deep recesses).
        v = sCurve(Math.min(1, v * 1.02), 1.65, 0.44)
        v = 0.04 + v * 0.74
      }

      // --- Smooth 3D Normal + Depth pen-and-ink crease detection ---
      const idxL = (y * w + (x - 1)) * 4
      const idxR = (y * w + (x + 1)) * 4
      const idxU = ((y - 1) * w + x) * 4
      const idxD = ((y + 1) * w + x) * 4

      const dnx = (nd[idxR] - nd[idxL]) / 255
      const dny = (nd[idxD] - nd[idxU]) / 255
      const dnx2 = (nd[idxR + 1] - nd[idxL + 1]) / 255
      const dny2 = (nd[idxD + 1] - nd[idxU + 1]) / 255
      const dzx = (nd[idxR + 2] - nd[idxL + 2]) / 255
      const dzy = (nd[idxD + 2] - nd[idxU + 2]) / 255

      const normGrad = Math.hypot(dnx, dny, dnx2, dny2)
      const depthGrad = Math.hypot(dzx, dzy)

      const normalInk = THREE.MathUtils.smoothstep(normGrad, isHead ? 0.13 : 0.12, isHead ? 0.42 : 0.38)
      const depthInk = THREE.MathUtils.smoothstep(depthGrad, 0.024, 0.085)
      const formInk = Math.min(1, Math.max(normalInk * 0.78, depthInk * 0.96))

      const borderInk = Math.min(1, smoothBorder[i] * 4.2 * (isHead ? 0.30 : 1))

      // Combine into crisp black illustration ink.
      const totalInk = Math.min(0.96, Math.max(formInk * 0.5, borderInk * 0.96))
      v *= 1 - totalInk * 0.90

      // --- Crisp inner silhouette rim catchlight so dark muscles pop off #08090a ---
      const avg1 = blurAlpha1[i] / 25
      const avg3 = blurAlpha3[i] / 121
      const innerRim = Math.max(0, avg1 - avg3) * 2.4
      if (innerRim > 0.02 && avg1 > 0.80) {
        v = Math.min(0.90, v + innerRim * (isTendon || isBone ? 0.10 : 0.22))
      }

      // Crisp dark ink outer contour around the silhouette.
      if (avg1 < 0.86 && a > 40) {
        const edgeDark = THREE.MathUtils.smoothstep(0.86 - avg1, 0, 0.42)
        v *= 1 - edgeDark * 0.72
      }

      const c = Math.max(0, Math.min(255, Math.round(v * 255)))
      out[o] = c
      out[o + 1] = c
      out[o + 2] = c
    }
  }
  data.set(out)
}

async function save(name: string, canvas: HTMLCanvasElement, type: string, quality?: number) {
  const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), type, quality))
  const r = await fetch(`/__kas/save?name=${name}`, { method: 'POST', body: blob })
  if (!r.ok) throw new Error(`save ${name}: ${r.status}`)
  log(`saved ${name} (${Math.round(blob.size / 1024)} kB)`)
}

function canvas2d(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const
}

const MIRROR_IMAGE = false
function mirrorImageData(img: ImageData, keepLeft: boolean, alphaSrc?: Uint8ClampedArray) {
  const { width: w, height: h, data: px } = img
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const mirrored = MIRROR_IMAGE && (keepLeft ? x >= w / 2 : x < w / 2)
      const sx = mirrored ? w - 1 - x : x
      const di = (y * w + x) * 4
      const si = (y * w + sx) * 4
      if (mirrored) {
        px[di] = px[si]
        px[di + 1] = px[si + 1]
        px[di + 2] = px[si + 2]
      }
      if (alphaSrc) px[di + 3] = alphaSrc[si]
    }
  }
}

async function run() {
  const [LW, LH] = SIZES.xl
  const SW = Math.round(LW * SS)
  const SH = Math.round(LH * SS)

  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  renderer.setSize(SW, SH, false)
  renderer.localClippingEnabled = true
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.8

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.05
  const { body, parts } = await build()
  scene.add(body)

  const camera = new THREE.OrthographicCamera(FRAME.left, FRAME.right, FRAME.top, FRAME.bottom, 0.1, 20)

  // High-contrast dramatic studio rig following the camera so front & back share sculpted chiaroscuro.
  const rig = new THREE.Group()
  const hemi = new THREE.HemisphereLight('#f2f5f8', '#08090a', 0.05)
  const key = new THREE.DirectionalLight('#ffffff', 1.38)
  key.position.set(-1.55, 2.45, 2.75)
  const fill = new THREE.DirectionalLight('#dce4ec', 0.22)
  fill.position.set(2.4, 0.35, 2.3)
  const rimL = new THREE.DirectionalLight('#e6f0ff', 2.0)
  rimL.position.set(-3.3, 1.35, -1.7)
  const rimR = new THREE.DirectionalLight('#e6f0ff', 1.45)
  rimR.position.set(3.3, 1.5, -1.7)
  const topRim = new THREE.DirectionalLight('#ffffff', 0.32)
  topRim.position.set(0.0, 3.2, -1.6)
  rig.add(hemi, key, fill, rimL, rimR, topRim)
  for (const l of [key, fill, rimL, rimR, topRim]) {
    rig.add(l.target)
    l.target.position.set(0, 0.9, 0)
  }
  scene.add(rig)

  const composer = new EffectComposer(renderer)
  composer.setPixelRatio(1)
  composer.setSize(SW, SH)
  const ao = new N8AOPass(scene, camera, SW, SH)
  ao.configuration.aoRadius = 0.075
  ao.configuration.distanceFalloff = 0.45
  ao.configuration.intensity = 5.4
  ao.configuration.color = new THREE.Color('black')
  ao.setQualityMode('Ultra')
  composer.addPass(ao)
  composer.addPass(new OutputPass())

  const idTarget = new THREE.WebGLRenderTarget(LW, LH, { depthBuffer: true })
  const readFlatTarget = () => {
    const buf = new Uint8Array(LW * LH * 4)
    renderer.setRenderTarget(idTarget)
    renderer.setClearColor(0x000000, 1)
    renderer.clear()
    renderer.render(scene, camera)
    renderer.readRenderTargetPixels(idTarget, 0, 0, LW, LH, buf)
    renderer.setRenderTarget(null)
    return buf
  }

  for (const view of ['front', 'back'] as const) {
    const yaw = YAW[view]
    camera.position.set(5 * Math.sin(yaw), 0.87, 5 * Math.cos(yaw))
    camera.lookAt(0, 0.87, 0)
    camera.updateMatrixWorld()
    rig.rotation.y = yaw
    const keepLeft = view === 'front'
    const MIRROR = false // geometry is already symmetric

    const hiddenSurface: THREE.Mesh[] = []
    for (const p of parts) {
      if (p.id && HIDE_ON_SURFACE.has(p.id) && p.mesh.visible) {
        hiddenSurface.push(p.mesh)
        p.mesh.visible = false
      }
    }

    // 1. Shaded anatomical render (with N8AO).
    RENDER_MODE.value = 0
    scene.background = new THREE.Color('#181b1e')
    composer.render()
    const [sc, sctx] = canvas2d(SW, SH)
    sctx.drawImage(renderer.domElement, 0, 0)
    const shaded = sctx.getImageData(0, 0, SW, SH)

    // 2. Antialiased silhouette coverage mask for clean alpha.
    RENDER_MODE.value = 1
    scene.background = new THREE.Color('#000000')
    setFlat(parts, () => [1, 1, 1])
    renderer.setRenderTarget(null)
    renderer.render(scene, camera)
    const [, mctx] = canvas2d(SW, SH)
    mctx.drawImage(renderer.domElement, 0, 0)
    const mask = mctx.getImageData(0, 0, SW, SH).data

    mirrorImageData(shaded, keepLeft, mask)

    // 3. View-space Normal + Depth buffer (supersampled, downscaled cleanly for pen-and-ink edges).
    RENDER_MODE.value = 2
    scene.background = new THREE.Color('#8080ff')
    renderer.setRenderTarget(null)
    renderer.render(scene, camera)
    const [nc, nctx] = canvas2d(SW, SH)
    nctx.drawImage(renderer.domElement, 0, 0)
    const ndHi = nctx.getImageData(0, 0, SW, SH)
    for (let y = 0; y < SH; y++) {
      for (let x = 0; x < SW; x++) {
        const mirrored = MIRROR && (keepLeft ? x >= SW / 2 : x < SW / 2)
        if (!mirrored) continue
        const sx = SW - 1 - x
        const di = (y * SW + x) * 4
        const si = (y * SW + sx) * 4
        ndHi.data[di] = 255 - ndHi.data[si]
        ndHi.data[di + 1] = ndHi.data[si + 1]
        ndHi.data[di + 2] = ndHi.data[si + 2]
        ndHi.data[di + 3] = 255
      }
    }
    nctx.putImageData(ndHi, 0, 0)
    const [, ndLoCtx] = canvas2d(LW, LH)
    ndLoCtx.imageSmoothingEnabled = true
    ndLoCtx.imageSmoothingQuality = 'high'
    ndLoCtx.drawImage(nc, 0, 0, LW, LH)
    const normDepth = ndLoCtx.getImageData(0, 0, LW, LH)

    // 4. Tissue kind map (R = tendon, G = bone, B = head).
    RENDER_MODE.value = 1
    scene.background = null
    setFlat(parts, (p) => [
      p.kind === 'tendon' ? 1 : 0,
      p.kind === 'bone' ? 1 : 0,
      p.kind === 'head' ? 1 : 0,
    ])
    const rawKind = readFlatTarget()
    const kindMap = new ImageData(LW, LH)
    for (let y = 0; y < LH; y++) {
      for (let x = 0; x < LW; x++) {
        const mirrored = MIRROR && (keepLeft ? x >= LW / 2 : x < LW / 2)
        const sx = mirrored ? LW - 1 - x : x
        const si = ((LH - 1 - y) * LW + sx) * 4
        const di = (y * LW + x) * 4
        kindMap.data[di] = rawKind[si]
        kindMap.data[di + 1] = rawKind[si + 1]
        kindMap.data[di + 2] = rawKind[si + 2]
        kindMap.data[di + 3] = 255
      }
    }

    // 5. Muscle IDs: visible muscles (R), then deep muscles on their own (G).
    setFlat(parts, (p) => [p.kind === 'muscle' ? INDEX[p.id!] / 255 : 0, 0, 0])
    const surface = readFlatTarget()

    for (const m of hiddenSurface) m.visible = true
    const hiddenForDeep: THREE.Mesh[] = []
    for (const p of parts) {
      if (p.kind !== 'muscle' || !DEEP.has(p.id!)) {
        if (p.mesh.visible) hiddenForDeep.push(p.mesh)
        p.mesh.visible = false
      }
    }
    const deep = readFlatTarget()
    for (const m of hiddenForDeep) m.visible = true

    const ids = new ImageData(LW, LH)
    for (let y = 0; y < LH; y++) {
      for (let x = 0; x < LW; x++) {
        const mirrored = MIRROR && (keepLeft ? x >= LW / 2 : x < LW / 2)
        const sx = mirrored ? LW - 1 - x : x
        const si = ((LH - 1 - y) * LW + sx) * 4
        const di = (y * LW + x) * 4
        ids.data[di] = surface[si]
        ids.data[di + 1] = deep[si]
        ids.data[di + 3] = 255
      }
    }

    cleanStringyAndBorders(shaded, normDepth, ids, LW, LH)
    sctx.putImageData(shaded, 0, 0)

    // 6. Downscale to lg (1200x2400), run illustration stylize pass, then save lg & sm.
    const [lc, lctx] = canvas2d(LW, LH)
    lctx.imageSmoothingEnabled = true
    lctx.imageSmoothingQuality = 'high'
    lctx.drawImage(sc, 0, 0, LW, LH)
    const final = lctx.getImageData(0, 0, LW, LH)
    stylize(final, ids, kindMap, normDepth, view)
    lctx.putImageData(final, 0, 0)

    for (const [size, [w, h]] of Object.entries(SIZES)) {
      const [oc, octx] = canvas2d(w, h)
      octx.imageSmoothingEnabled = true
      octx.imageSmoothingQuality = 'high'
      octx.drawImage(lc, 0, 0, w, h)
      await save(`${view}-${size}.webp`, oc, 'image/webp', 0.93)

      const [ic, ictx] = canvas2d(w, h)
      if (w === LW) {
        ictx.putImageData(ids, 0, 0)
      } else {
        const small = new ImageData(w, h)
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const si = (Math.floor(((y + 0.5) * LH) / h) * LW + Math.floor(((x + 0.5) * LW) / w)) * 4
            const di = (y * w + x) * 4
            small.data[di] = ids.data[si]
            small.data[di + 1] = ids.data[si + 1]
            small.data[di + 3] = 255
          }
        }
        ictx.putImageData(small, 0, 0)
      }
      await save(`${view}-${size}-id.png`, ic, 'image/png')
    }

    const preview = document.getElementById('preview') as HTMLDivElement
    lc.style.height = '70vh'
    preview.appendChild(lc)
  }
  log('done')
}

run().catch((e) => log(`error: ${e instanceof Error ? e.stack : e}`))
