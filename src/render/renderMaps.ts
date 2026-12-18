/**
 * Dev-only tool (open /render.html on the dev server): renders the anatomy model
 * once, front and back, into high-resolution images plus muscle-id maps, and
 * saves them into public/maps. The app shows these images instead of live 3D.
 *
 * Outputs per view (front, back) and size (lg 1200x2400, sm 480x960):
 *   <view>-<size>.webp     shaded body on transparent background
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
import { FLAT_MODE, applyMuscleLook, principalAxis } from './muscleShader'
import { HEAD_CUT_Y, sculptHead } from './head'

const SIZES = { lg: [1200, 2400], sm: [480, 960] } as const
const SS = 1.5 // supersampling for the shaded image
// Ortho frame relative to the camera, which sits at y = 0.87 (body spans y -0.03..1.77).
const FRAME = { left: -0.45, right: 0.45, top: 0.9, bottom: -0.9 }
const BODY_SCALE = new THREE.Vector3(1.07, 1, 1.07)

type Kind = 'muscle' | 'base_muscle' | 'tendon' | 'bone' | 'head'

const INFLATE: Record<string, number> = {
  chest_upper: 0.015, chest_mid: 0.018, chest_lower: 0.015,
  front_delts: 0.016, side_delts: 0.019, rear_delts: 0.014,
  biceps: 0.015, triceps: 0.015, brachialis: 0.009, brachioradialis: 0.008,
  forearm_flexors: 0.007, forearm_extensors: 0.007,
  lats: 0.014, upper_traps: 0.017, mid_traps: 0.011, lower_traps: 0.009, teres_major: 0.01,
  quads: 0.017, hamstrings: 0.014, adductors: 0.01, glute_max: 0.015, glute_med: 0.01,
  gastrocnemius: 0.014, soleus: 0.009, abs: 0.007, obliques: 0.009, serratus: 0.008, neck: 0.008,
}

/** Muscles whose source mesh is stringy; fibres would only add noise. */
const SMOOTH = new Set(['obliques', 'serratus', ''])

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

/** Small stable lightness offset per muscle so neighbours read apart. */
function tone(id: string | null): number {
  if (!id) return 0
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return ((h % 1000) / 1000 - 0.5) * 0.07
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

  const headClip = new THREE.Plane(new THREE.Vector3(0, -1, 0), HEAD_CUT_Y)
  const parts: Part[] = []
  const grey = new THREE.Color('#7b8187')
  const make = (kind: Kind, id: string | null, geo: THREE.BufferGeometry, ws: number) => {
    const mat = new THREE.MeshPhysicalMaterial({
      roughness: kind === 'bone' ? 0.7 : 0.46,
      clearcoat: kind === 'muscle' || kind === 'base_muscle' || kind === 'head' ? 0.35 : 0.1,
      clearcoatRoughness: 0.42,
      sheen: kind === 'tendon' ? 0.6 : 0.25,
      sheenRoughness: 0.5,
    })
    const c = grey.clone()
    if (kind === 'tendon') c.set('#979ca0')
    if (kind === 'bone') c.set('#9c9a94')
    c.offsetHSL(0, 0, tone(id))
    mat.color.copy(c)
    if (kind !== 'muscle' && kind !== 'head') {
      mat.clippingPlanes = [headClip]
      mat.polygonOffset = true
      mat.polygonOffsetFactor = 2
      mat.polygonOffsetUnits = 2
    }
    const muscleLike = kind === 'muscle' || kind === 'base_muscle'
    applyMuscleLook(
      mat,
      {
        inflate: kind === 'muscle' ? (INFLATE[id!] ?? 0.006) : kind === 'base_muscle' ? 0.002 : 0,
        axis: muscleLike ? principalAxis(geo) : new THREE.Vector3(0, 1, 0),
        fibre: muscleLike && !SMOOTH.has(id ?? '') ? 1.2 : 0,
        edge: kind === 'muscle' ? 0.36 : kind === 'head' ? 0.5 : 0.45,
      },
      ws,
    )
    return mat
  }
  body.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const { kind, id } = classify(mesh)
    const mat = make(kind, id, mesh.geometry, mesh.getWorldScale(new THREE.Vector3()).y || 1)
    mesh.material = mat
    parts.push({ mesh, mat, kind, id })
  })
  const headMat = make('head', null, new THREE.BufferGeometry(), 1)
  const head = new THREE.Mesh(sculptHead(), headMat)
  body.add(head)
  parts.push({ mesh: head, mat: headMat, kind: 'head', id: null })
  return { body, parts }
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
 * The source obliques and serratus are stringy strips with gaps. Close the
 * gaps (dilate then erode) and replace their shading with a soft, masked blur.
 */
function smoothStringy(shaded: ImageData, ids: ImageData, lw: number, lh: number) {
  const target = new Set(['obliques', 'serratus'].map((id) => INDEX[id]))
  const n = lw * lh
  const m = new Float32Array(n)
  for (let i = 0; i < n; i++) m[i] = target.has(ids.data[i * 4]) ? 1 : 0
  const R = 7
  const dil = boxSum(m, lw, lh, R)
  const d = new Float32Array(n)
  for (let i = 0; i < n; i++) d[i] = dil[i] > 0 ? 0 : 1
  const ero = boxSum(d, lw, lh, R)
  const closed = new Uint8Array(n)
  for (let i = 0; i < n; i++) closed[i] = ero[i] === 0 && ids.data[i * 4 + 0] !== 0 ? 1 : ero[i] === 0 && m[i] === 0 ? 2 : 0
  // Gap pixels (closed, but not a target muscle) take the most common target id around them.
  for (let y = 0; y < lh; y++)
    for (let x = 0; x < lw; x++) {
      const i = y * lw + x
      if (closed[i] === 0 || m[i] === 1) continue
      const id = ids.data[i * 4]
      if (id !== 0 && !target.has(id)) {
        closed[i] = 0
        continue
      }
      let best = 0
      for (let r = 1; r <= R * 2 && !best; r++)
        for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
          const xx = x + dx
          const yy = y + dy
          if (xx < 0 || yy < 0 || xx >= lw || yy >= lh) continue
          const v = ids.data[(yy * lw + xx) * 4]
          if (target.has(v)) best = v
        }
      if (best) ids.data[i * 4] = best
      else closed[i] = 0
    }
  // Masked blur of the shaded image (supersampled grid).
  const sw = shaded.width
  const sh = shaded.height
  const sn = sw * sh
  const inMask = new Float32Array(sn)
  const ch = [new Float32Array(sn), new Float32Array(sn), new Float32Array(sn)]
  const lwOf = (x: number) => Math.min(lw - 1, Math.floor((x * lw) / sw))
  const lhOf = (y: number) => Math.min(lh - 1, Math.floor((y * lh) / sh))
  for (let y = 0; y < sh; y++)
    for (let x = 0; x < sw; x++) {
      const i = y * sw + x
      const li = lhOf(y) * lw + lwOf(x)
      if (m[li] === 1 && shaded.data[i * 4 + 3] > 200) {
        inMask[i] = 1
        for (let c = 0; c < 3; c++) ch[c][i] = shaded.data[i * 4 + c]
      }
    }
  const r = Math.round(9 * (sw / lw))
  const wsum = boxSum(inMask, sw, sh, r)
  const sums = ch.map((c) => boxSum(c, sw, sh, r))
  for (let y = 0; y < sh; y++)
    for (let x = 0; x < sw; x++) {
      const i = y * sw + x
      const li = lhOf(y) * lw + lwOf(x)
      if (!closed[li] || wsum[i] < 1) continue
      const k = m[li] === 1 ? 0.75 : 1
      for (let c = 0; c < 3; c++) {
        const v = shaded.data[i * 4 + c]
        shaded.data[i * 4 + c] = v + (sums[c][i] / wsum[i] - v) * k
      }
      shaded.data[i * 4 + 3] = 255
    }
}

/**
 * Illustration pass: greyscale with a contrast curve (muscle bellies darker,
 * tendons and bone lighter) and ink lines wherever one muscle meets another.
 */
function stylize(img: ImageData, ids: ImageData) {
  const { width: w, height: h, data } = img
  const id = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : data[(y * w + x) * 4 + 3] < 110 ? -1 : ids.data[(y * w + x) * 4])
  const out = new Uint8ClampedArray(data)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4
      if (data[o + 3] === 0) continue
      const me = ids.data[o]
      let v = (data[o] * 0.3 + data[o + 1] * 0.59 + data[o + 2] * 0.11) / 255
      v = me ? Math.min(1, Math.pow(v, 1.55) * 1.18) : Math.min(1, Math.pow(v, 0.85) * 1.05)
      // Ink: neighbours at distance 1 give the line, distance 2 a soft shoulder.
      const self = id(x, y)
      if (self >= 0) {
        let near = false
        let far = false
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (id(x + dx, y + dy) !== self) near = true
          else if (id(x + dx * 2, y + dy * 2) !== self) far = true
        }
        if (near) v *= 0.22
        else if (far) v *= 0.62
      }
      const c = Math.round(v * 255)
      out[o] = c
      out[o + 1] = c
      out[o + 2] = c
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

async function run() {
  const [LW, LH] = SIZES.lg
  const SW = Math.round(LW * SS)
  const SH = Math.round(LH * SS)
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  renderer.setSize(SW, SH, false)
  renderer.localClippingEnabled = true
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.92

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.07
  const { body, parts } = await build()
  scene.add(body)

  const camera = new THREE.OrthographicCamera(FRAME.left, FRAME.right, FRAME.top, FRAME.bottom, 0.1, 20)
  // Light rig follows the camera so both views get the same studio look.
  const rig = new THREE.Group()
  const hemi = new THREE.HemisphereLight('#ffffff', '#1c1f22', 0.14)
  const key = new THREE.DirectionalLight('#ffffff', 1.15)
  key.position.set(-1.6, 2.4, 3)
  const rim = new THREE.DirectionalLight('#dfe9ff', 1.6)
  rim.position.set(-2.8, 1.2, -2.2)
  const rim2 = new THREE.DirectionalLight('#dfe9ff', 0.9)
  rim2.position.set(2.8, 1.6, -2.2)
  const fill = new THREE.DirectionalLight('#ffffff', 0.28)
  fill.position.set(2, 0.2, 2.5)
  rig.add(hemi, key, rim, rim2, fill)
  for (const l of [key, rim, rim2, fill]) {
    rig.add(l.target)
    l.target.position.set(0, 0.9, 0)
  }
  scene.add(rig)

  const composer = new EffectComposer(renderer)
  composer.setPixelRatio(1)
  composer.setSize(SW, SH)
  const ao = new N8AOPass(scene, camera, SW, SH)
  ao.configuration.aoRadius = 0.06
  ao.configuration.distanceFalloff = 0.5
  ao.configuration.intensity = 3.4
  ao.configuration.color = new THREE.Color('black')
  ao.setQualityMode('Ultra')
  composer.addPass(ao)
  composer.addPass(new OutputPass())

  const idTarget = new THREE.WebGLRenderTarget(LW, LH, { depthBuffer: true })
  const readIds = () => {
    const buf = new Uint8Array(LW * LH * 4)
    renderer.setRenderTarget(idTarget)
    renderer.setClearColor(0x000000, 1)
    renderer.clear()
    renderer.render(scene, camera)
    renderer.readRenderTargetPixels(idTarget, 0, 0, LW, LH, buf)
    renderer.setRenderTarget(null)
    return buf // bottom-up rows
  }

  for (const view of ['front', 'back'] as const) {
    const z = view === 'front' ? 5 : -5
    camera.position.set(0, 0.87, z)
    camera.lookAt(0, 0.87, 0)
    camera.updateMatrixWorld()
    rig.rotation.y = view === 'front' ? 0 : Math.PI
    // The model is complete on the body's right side (x < 0): screen left from
    // the front, screen right from the back. That half is mirrored onto the other.
    const keepLeft = view === 'front'

    // 1. Shaded image.
    FLAT_MODE.value = 0
    scene.background = new THREE.Color('#4a4f54')
    composer.render()
    const [sc, sctx] = canvas2d(SW, SH)
    sctx.drawImage(renderer.domElement, 0, 0)
    const shaded = sctx.getImageData(0, 0, SW, SH)

    // 2. Coverage mask (antialiased silhouette) for alpha.
    FLAT_MODE.value = 1
    scene.background = new THREE.Color('#000000')
    setFlat(parts, () => [1, 1, 1])
    renderer.setRenderTarget(null)
    renderer.render(scene, camera)
    const [, mctx] = canvas2d(SW, SH)
    mctx.drawImage(renderer.domElement, 0, 0)
    const mask = mctx.getImageData(0, 0, SW, SH).data

    const px = shaded.data
    for (let y = 0; y < SH; y++) {
      for (let x = 0; x < SW; x++) {
        const mirrored = keepLeft ? x >= SW / 2 : x < SW / 2
        const sx = mirrored ? SW - 1 - x : x
        const di = (y * SW + x) * 4
        const si = (y * SW + sx) * 4
        if (mirrored) {
          px[di] = px[si]
          px[di + 1] = px[si + 1]
          px[di + 2] = px[si + 2]
        }
        px[di + 3] = mask[si]
      }
    }
    // 3. Muscle ids: visible muscles, then deep muscles on their own.
    scene.background = null
    setFlat(parts, (p) => [p.kind === 'muscle' ? INDEX[p.id!] / 255 : 0, 0, 0])
    const surface = readIds()
    const hidden: THREE.Mesh[] = []
    for (const p of parts) {
      if (p.kind !== 'muscle' || !DEEP.has(p.id!)) {
        if (p.mesh.visible) hidden.push(p.mesh)
        p.mesh.visible = false
      }
    }
    const deep = readIds()
    for (const m of hidden) m.visible = true
    const ids = new ImageData(LW, LH)
    for (let y = 0; y < LH; y++) {
      for (let x = 0; x < LW; x++) {
        const mirrored = keepLeft ? x >= LW / 2 : x < LW / 2
        const sx = mirrored ? LW - 1 - x : x
        const si = ((LH - 1 - y) * LW + sx) * 4
        const di = (y * LW + x) * 4
        ids.data[di] = surface[si]
        ids.data[di + 1] = deep[si]
        ids.data[di + 3] = 255
      }
    }

    smoothStringy(shaded, ids, LW, LH)
    sctx.putImageData(shaded, 0, 0)

    // 4. Downscale, stylize at full size, then write lg and sm.
    const [lc, lctx] = canvas2d(LW, LH)
    lctx.imageSmoothingEnabled = true
    lctx.imageSmoothingQuality = 'high'
    lctx.drawImage(sc, 0, 0, LW, LH)
    const final = lctx.getImageData(0, 0, LW, LH)
    stylize(final, ids)
    lctx.putImageData(final, 0, 0)
    for (const [size, [w, h]] of Object.entries(SIZES)) {
      const [oc, octx] = canvas2d(w, h)
      octx.imageSmoothingEnabled = true
      octx.imageSmoothingQuality = 'high'
      octx.drawImage(lc, 0, 0, w, h)
      await save(`${view}-${size}.webp`, oc, 'image/webp', 0.92)
      const [ic, ictx] = canvas2d(w, h)
      if (w === LW) ictx.putImageData(ids, 0, 0)
      else {
        const small = new ImageData(w, h)
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const si = (Math.floor(((y + 0.5) * LH) / h) * LW + Math.floor(((x + 0.5) * LW) / w)) * 4
            const di = (y * w + x) * 4
            small.data[di] = ids.data[si]
            small.data[di + 1] = ids.data[si + 1]
            small.data[di + 3] = 255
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
