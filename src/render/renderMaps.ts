/**
 * Dev-only tool (open /render.html on the dev server): renders the anatomy model
 * once, front and back, into high-resolution illustrated greyscale plates plus
 * pixel-aligned muscle-id maps, and saves them into public/maps.
 *
 * Outputs per view (front, back) and size (xl 2160x4320, lg 1200x2400, sm 480x960):
 *   <view>-<size>.webp     light-grey sculptural anatomy plate on transparent background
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
import { paintPlate } from './paint'
import { headClipPlane, napeClipPlane, sculptHead } from './head'

const SIZES = { xl: [2160, 4320], lg: [1200, 2400], sm: [480, 960] } as const
const SS = 1.25 // 2700x5400 supersampled shaded + normal/depth render

/** Fine, dense, mid-tone fibre striations matching reference density. */
const FIBRE_BUMP_SCALE = 0.60
const FIBRE_INK_SCALE = 1.15

/** Lean athletic horizontal proportion (slimmer than 1.07). */
const BODY_SCALE = new THREE.Vector3(0.98, 1, 0.98)

/**
 * Smooth C1 vertical elongation below the knee (in renderer geometry only, never modifying GLB).
 * Lengthens knee-to-ankle (~0.335 m -> ~0.445 m) to match hip-to-knee (~0.447 m), while keeping
 * thighs/torso/head (y >= 0.475) and foot height (y <= 0.060) undistorted.
 */
const SHIN_K = 1.35
const SHIN_Y0 = 0.060
const SHIN_Y1 = 0.105
const SHIN_Y2 = 0.375
const SHIN_Y3 = 0.475

const smooth01 = (t: number) => {
  const c = Math.max(0, Math.min(1, t))
  return c * c * (3 - 2 * c)
}
const smoothInt = (t: number) => {
  const c = Math.max(0, Math.min(1, t))
  return c * c * c - 0.5 * c * c * c * c
}

function stretchLowerLegDeriv(y: number): number {
  let w = 0
  if (y >= SHIN_Y3 || y <= SHIN_Y0) w = 0
  else if (y >= SHIN_Y2) w = smooth01((SHIN_Y3 - y) / (SHIN_Y3 - SHIN_Y2))
  else if (y >= SHIN_Y1) w = 1
  else w = smooth01((y - SHIN_Y0) / (SHIN_Y1 - SHIN_Y0))
  return 1 + (SHIN_K - 1) * w
}

function stretchLowerLegY(y: number): number {
  if (y >= SHIN_Y3) return y
  const extra = SHIN_K - 1
  let delta = 0
  // Upper knee blend [SHIN_Y2, SHIN_Y3]
  const uTop = Math.min(1, (SHIN_Y3 - Math.max(y, SHIN_Y2)) / (SHIN_Y3 - SHIN_Y2))
  delta += extra * (SHIN_Y3 - SHIN_Y2) * smoothInt(uTop)
  // Constant shin stretch plateau [SHIN_Y1, SHIN_Y2]
  if (y < SHIN_Y2) {
    delta += extra * (SHIN_Y2 - Math.max(y, SHIN_Y1))
  }
  // Lower ankle blend [SHIN_Y0, SHIN_Y1]
  if (y < SHIN_Y1) {
    const tLow = Math.max(0, (y - SHIN_Y0) / (SHIN_Y1 - SHIN_Y0))
    delta += extra * (SHIN_Y1 - SHIN_Y0) * (0.5 - smoothInt(tLow))
  }
  return y - delta
}

const ANKLE_BAND_Y: [number, number] = [stretchLowerLegY(0.130), stretchLowerLegY(0.094)]

// Ortho frame centered on the elongated figure (y spans -0.113..1.715, total ~1.828 m).
const CAM_Y = 0.805
const FRAME = { left: -0.475, right: 0.475, top: 0.95, bottom: -0.95 }

/**
 * The model's right half (x < 0) is the clean one. Both halves are baked in world space
 * with the exact same shin elongation so shaded renders and -id.png maps stay pixel-aligned.
 */
const KEEP_RIGHT = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0.0004)
const KEEP_MIRROR = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0.0004)

/** Camera yaw per view: 3/4 turn, face toward the viewer's left. */
const YAW = { front: THREE.MathUtils.degToRad(34), back: Math.PI - THREE.MathUtils.degToRad(34) }

/**
 * World-space float copy of a mesh's geometry with smooth lower-leg elongation baked in,
 * optionally mirrored across X (with triangle winding flipped).
 */
function bakedWorldGeometry(mesh: THREE.Mesh, mirror: boolean): THREE.BufferGeometry {
  const src = mesh.geometry
  const m = mirror ? new THREE.Matrix4().makeScale(-1, 1, 1).multiply(mesh.matrixWorld) : mesh.matrixWorld.clone()
  const nm = new THREE.Matrix3().getNormalMatrix(m)
  const pos = src.getAttribute('position')
  const nor = src.getAttribute('normal')
  const p = new Float32Array(pos.count * 3)
  const n = new Float32Array(pos.count * 3)
  const v = new THREE.Vector3()
  const nv = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(m)
    const origY = v.y
    v.y = stretchLowerLegY(origY)
    v.toArray(p, i * 3)
    if (nor) {
      nv.fromBufferAttribute(nor, i).applyMatrix3(nm)
      nv.y /= stretchLowerLegDeriv(origY)
      nv.normalize().toArray(n, i * 3)
    }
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
    out[i + 1] = mirror ? c : b
    out[i + 2] = mirror ? b : c
  }
  g.setIndex(new THREE.BufferAttribute(out, 1))
  if (!nor) g.computeVertexNormals()
  return g
}

type Kind = 'muscle' | 'base_muscle' | 'tendon' | 'bone' | 'head'

/** Lean, defined athletic muscle inflation (slimmer than bulky bodybuilder). */
const INFLATE: Record<string, number> = {
  chest_upper: 0.011, chest_mid: 0.014, chest_lower: 0.011,
  front_delts: 0.012, side_delts: 0.014, rear_delts: 0.011,
  biceps: 0.012, triceps: 0.012, brachialis: 0.007, brachioradialis: 0.007,
  forearm_flexors: 0.005, forearm_extensors: 0.005,
  lats: 0.011, upper_traps: 0.013, mid_traps: 0.009, lower_traps: 0.011, teres_major: 0.008,
  quads: 0.013, hamstrings: 0.011, adductors: 0.008, glute_max: 0.012, glute_med: 0.009,
  gastrocnemius: 0.011, soleus: 0.008, abs: 0.006, obliques: 0.013, serratus: 0.014, neck: 0.004,
}

/**
 * Deep muscles hidden during superficial passes so they never poke through obliques/serratus.
 * They are still rendered into the G-channel deep-muscle ID pass.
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

/** Fine, dense anatomical fibre directions & radiating fan origins (mirrored +X world space). */
const FIBRE_SPEC: Record<string, FibreSpec> = {
  chest_upper: { fanOrigin: [0.22, 1.36, 0.05], fanRef: [-0.95, 0.15, 0.25], fanFreq: 86, fibre: 1.0, fibreInk: 0.56 },
  chest_mid: { fanOrigin: [0.22, 1.35, 0.06], fanRef: [-0.96, -0.1, 0.25], fanFreq: 90, fibre: 1.0, fibreInk: 0.58 },
  chest_lower: { fanOrigin: [0.22, 1.34, 0.06], fanRef: [-0.9, -0.35, 0.25], fanFreq: 86, fibre: 1.0, fibreInk: 0.56 },
  front_delts: { fanOrigin: [0.22, 1.23, 0.03], fanRef: [-0.2, 0.96, 0.15], fanFreq: 80, fibre: 0.95, fibreInk: 0.52 },
  side_delts: { fanOrigin: [0.23, 1.23, 0.01], fanRef: [-0.15, 0.98, 0.05], fanFreq: 82, fibre: 0.95, fibreInk: 0.52 },
  rear_delts: { fanOrigin: [0.22, 1.23, -0.02], fanRef: [-0.25, 0.94, -0.2], fanFreq: 82, fibre: 0.95, fibreInk: 0.52 },
  upper_traps: { fanOrigin: [0.19, 1.43, -0.01], fanRef: [-0.78, 0.6, -0.12], fanFreq: 76, fibre: 0.9, fibreInk: 0.50 },
  mid_traps: { fanOrigin: [0.19, 1.41, -0.03], fanRef: [-0.98, 0.05, -0.15], fanFreq: 80, fibre: 0.95, fibreInk: 0.52 },
  lower_traps: { fanOrigin: [0.18, 1.39, -0.04], fanRef: [-0.58, -0.8, -0.15], fanFreq: 80, fibre: 0.95, fibreInk: 0.52 },
  lats: { fanOrigin: [0.21, 1.32, -0.02], fanRef: [-0.62, -0.76, -0.15], fanFreq: 86, fibre: 1.0, fibreInk: 0.56 },
  teres_major: { fanOrigin: [0.21, 1.33, -0.02], fanRef: [-0.88, -0.4, -0.2], fanFreq: 76, fibre: 0.9, fibreInk: 0.48 },
  rotator_cuff: { fanOrigin: [0.21, 1.35, -0.03], fanRef: [-0.92, -0.25, -0.25], fanFreq: 78, fibre: 0.9, fibreInk: 0.48 },
  glute_max: { fanOrigin: [0.18, 0.79, -0.02], fanRef: [-0.84, 0.52, -0.15], fanFreq: 84, fibre: 0.95, fibreInk: 0.54 },
  glute_med: { fanOrigin: [0.17, 0.82, 0.01], fanRef: [-0.35, 0.92, 0.1], fanFreq: 76, fibre: 0.9, fibreInk: 0.48 },
  abs: { axis: [0, 1, 0], fibre: 0.75, fibreInk: 0.40 },
  obliques: { axis: [0.58, -0.8, 0.14], fibre: 0.65, fibreInk: 0.42 },
  serratus: { axis: [0.88, -0.4, 0.25], fibre: 0.65, fibreInk: 0.42 },
  neck: { axis: [-0.28, 0.94, 0.2], fibre: 0.85, fibreInk: 0.46 },
  lower_back: { axis: [0.08, 0.99, 0], fibre: 0.85, fibreInk: 0.46 },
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

/** Subtle per-muscle tonal variation so adjacent bellies read apart gently. */
function tone(id: string | null): number {
  if (!id) return 0
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return ((h % 1000) / 1000 - 0.5) * 0.032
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
  /** Body's left half, built as a mirror of the right. */
  mirrored?: boolean
}

async function build() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.loadAsync('/models/muscles.glb')
  const sourceBody = new THREE.Group()
  sourceBody.scale.copy(BODY_SCALE)
  sourceBody.add(gltf.scene)
  sourceBody.updateMatrixWorld(true)

  const headClip = headClipPlane()
  const napeClip = napeClipPlane()
  const parts: Part[] = []

  const make = (kind: Kind, id: string | null, geo: THREE.BufferGeometry) => {
    const isMuscle = kind === 'muscle' || kind === 'base_muscle'
    const mat = new THREE.MeshPhysicalMaterial({
      roughness: kind === 'bone' ? 0.48 : kind === 'tendon' ? 0.44 : kind === 'head' ? 0.48 : 0.46,
      clearcoat: isMuscle ? 0.10 : kind === 'head' ? 0.08 : 0.05,
      clearcoatRoughness: 0.42,
      sheen: kind === 'tendon' ? 0.42 : 0.16,
      sheenRoughness: 0.48,
    })

    // Sculpted silver-grey muscles with strong directional value range (bright near-white peaks, deep shadows).
    const c = new THREE.Color('#666c72')
    if (kind === 'base_muscle') c.set('#5a6066')
    if (kind === 'tendon') c.set('#848a90')
    if (kind === 'bone') c.set('#888b88')
    if (kind === 'head') c.set('#72787e')
    c.offsetHSL(0, 0, tone(id))
    mat.color.copy(c)

    if (kind !== 'muscle' && kind !== 'head') {
      mat.clippingPlanes = [headClip]
      mat.polygonOffset = true
      mat.polygonOffsetFactor = 2
      mat.polygonOffsetUnits = 2
    } else if (id === 'upper_traps') {
      mat.clippingPlanes = [napeClip]
    }

    const spec = id ? FIBRE_SPEC[id] : undefined
    const axis = spec?.axis
      ? new THREE.Vector3(...spec.axis).normalize()
      : isMuscle
        ? principalAxis(geo)
        : new THREE.Vector3(0, 1, 0)

    const look: MuscleLook = {
      inflate: kind === 'muscle' ? (INFLATE[id!] ?? 0.005) : kind === 'base_muscle' ? 0.0015 : 0,
      axis,
      fanOrigin: spec?.fanOrigin ? new THREE.Vector3(...spec.fanOrigin) : undefined,
      fanRef: spec?.fanRef ? new THREE.Vector3(...spec.fanRef) : undefined,
      fanFreq: spec?.fanFreq,
      fibre: (kind === 'muscle' ? (spec?.fibre ?? 0.92) : kind === 'base_muscle' ? 0.50 : 0) * FIBRE_BUMP_SCALE,
      fibreInk: (kind === 'muscle' ? (spec?.fibreInk ?? 0.48) : kind === 'base_muscle' ? 0.24 : 0) * FIBRE_INK_SCALE,
      edge: kind === 'muscle' ? 0.08 : kind === 'base_muscle' ? 0.12 : kind === 'head' ? 0.14 : 0.28,
      isHead: kind === 'head',
      isAbs: id === 'abs',
      bodyAccents: kind !== 'head',
      ankleY: ANKLE_BAND_Y,
    }
    applyMuscleLook(mat, look, 1)
    return mat
  }

  const meshes: THREE.Mesh[] = []
  sourceBody.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh)
  })

  const root = new THREE.Group()
  for (const mesh of meshes) {
    const { kind, id } = classify(mesh)

    const rightGeo = bakedWorldGeometry(mesh, false)
    const rmat = make(kind, id, rightGeo)
    rmat.clippingPlanes = [...(rmat.clippingPlanes ?? []), KEEP_RIGHT]
    const rightMesh = new THREE.Mesh(rightGeo, rmat)
    rightMesh.name = mesh.name
    root.add(rightMesh)
    parts.push({ mesh: rightMesh, mat: rmat, kind, id })

    const leftGeo = bakedWorldGeometry(mesh, true)
    const lmat = make(kind, id, leftGeo)
    lmat.clippingPlanes = [...(lmat.clippingPlanes ?? []), KEEP_MIRROR]
    const leftMesh = new THREE.Mesh(leftGeo, lmat)
    leftMesh.name = mesh.name
    root.add(leftMesh)
    parts.push({ mesh: leftMesh, mat: lmat, kind, id, mirrored: true })
  }

  const headGeo = sculptHead()
  const headMat = make('head', null, headGeo)
  const head = new THREE.Mesh(headGeo, headMat)
  root.add(head)
  parts.push({ mesh: head, mat: headMat, kind: 'head', id: null })

  return { body: root, parts }
}

function setFlat(parts: Part[], color: (p: Part) => [number, number, number]) {
  for (const p of parts) {
    const [r, g, b] = color(p)
    ;(p.mat.userData.flatColor as { value: THREE.Vector3 }).value.set(r, g, b)
  }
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

function applyAlpha(img: ImageData, alphaSrc: Uint8ClampedArray) {
  const px = img.data
  for (let i = 0; i < px.length; i += 4) px[i + 3] = alphaSrc[i]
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
  renderer.toneMappingExposure = 0.88

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.04
  const { body, parts } = await build()
  scene.add(body)

  const camera = new THREE.OrthographicCamera(FRAME.left, FRAME.right, FRAME.top, FRAME.bottom, 0.1, 20)

  // Sculptural directional chiaroscuro lighting: steep side-top key creates bright near-white peaks & deep shadow sides.
  const rig = new THREE.Group()
  const hemi = new THREE.HemisphereLight('#eef2f6', '#060708', 0.03)
  const key = new THREE.DirectionalLight('#ffffff', 1.68)
  key.position.set(-2.55, 2.40, 1.65)
  const fill = new THREE.DirectionalLight('#d8e0e8', 0.10)
  fill.position.set(2.6, 0.30, 1.9)
  const rimL = new THREE.DirectionalLight('#eef4ff', 1.18)
  rimL.position.set(-3.2, 1.35, -1.7)
  const rimR = new THREE.DirectionalLight('#eef4ff', 0.78)
  rimR.position.set(3.2, 1.5, -1.7)
  const topRim = new THREE.DirectionalLight('#ffffff', 0.22)
  topRim.position.set(0.0, 3.2, -1.5)
  rig.add(hemi, key, fill, rimL, rimR, topRim)
  for (const l of [key, fill, rimL, rimR, topRim]) {
    rig.add(l.target)
    l.target.position.set(0, CAM_Y, 0)
  }
  scene.add(rig)

  const composer = new EffectComposer(renderer)
  composer.setPixelRatio(1)
  composer.setSize(SW, SH)
  const ao = new N8AOPass(scene, camera, SW, SH)
  ao.configuration.aoRadius = 0.088
  ao.configuration.distanceFalloff = 0.42
  ao.configuration.intensity = 6.8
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
    camera.position.set(5 * Math.sin(yaw), CAM_Y, 5 * Math.cos(yaw))
    camera.lookAt(0, CAM_Y, 0)
    camera.updateMatrixWorld()
    rig.rotation.y = yaw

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
    applyAlpha(shaded, mask)

    // 3. View-space Normal + Depth buffer (supersampled, downscaled cleanly).
    RENDER_MODE.value = 2
    scene.background = new THREE.Color('#8080ff')
    renderer.setRenderTarget(null)
    renderer.render(scene, camera)
    const [nc, nctx] = canvas2d(SW, SH)
    nctx.drawImage(renderer.domElement, 0, 0)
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
        const si = ((LH - 1 - y) * LW + x) * 4
        const di = (y * LW + x) * 4
        kindMap.data[di] = rawKind[si]
        kindMap.data[di + 1] = rawKind[si + 1]
        kindMap.data[di + 2] = rawKind[si + 2]
        kindMap.data[di + 3] = 255
      }
    }

    // Fibre streaks, fascia field and the painted detail of the head.
    RENDER_MODE.value = 3
    const rawDetail = readFlatTarget()
    const detail = new ImageData(LW, LH)
    for (let y = 0; y < LH; y++) detail.data.set(rawDetail.subarray((LH - 1 - y) * LW * 4, (LH - y) * LW * 4), y * LW * 4)
    RENDER_MODE.value = 1

    // 5. Muscle IDs: visible muscles (R), then deep muscles on their own (G).
    setFlat(parts, (p) => [p.kind === 'muscle' ? INDEX[p.id!] / 255 : 0, 0, p.mirrored ? 1 : 0])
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
    const side = new Uint8Array(LW * LH)
    for (let y = 0; y < LH; y++) {
      for (let x = 0; x < LW; x++) {
        const si = ((LH - 1 - y) * LW + x) * 4
        const di = (y * LW + x) * 4
        ids.data[di] = surface[si]
        ids.data[di + 1] = deep[si]
        side[y * LW + x] = surface[si + 2] > 128 ? 1 : 0
        ids.data[di + 3] = 255
      }
    }

    sctx.putImageData(shaded, 0, 0)

    // 6. Downscale to xl (2160x4320), run stylize pass, then save xl, lg, sm.
    const [lc, lctx] = canvas2d(LW, LH)
    lctx.imageSmoothingEnabled = true
    lctx.imageSmoothingQuality = 'high'
    lctx.drawImage(sc, 0, 0, LW, LH)
    const final = lctx.getImageData(0, 0, LW, LH)
    const v3 = new THREE.Vector3()
    const plate = paintPlate({
      w: LW,
      h: LH,
      shaded: final,
      normDepth,
      kinds: kindMap,
      detail,
      ids,
      side,
      index: INDEX,
      view,
      project: (x, y, z) => {
        v3.set(x, y, z).project(camera)
        return [(v3.x * 0.5 + 0.5) * LW, (0.5 - v3.y * 0.5) * LH]
      },
    })
    lctx.putImageData(plate, 0, 0)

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
