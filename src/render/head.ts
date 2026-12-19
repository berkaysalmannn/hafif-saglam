import * as THREE from 'three'

/** Tilted clip plane that removes the raw skull/jaw while keeping neck and upper traps intact. */
export function headClipPlane(): THREE.Plane {
  const normal = new THREE.Vector3(0, -1, -0.26).normalize()
  const point = new THREE.Vector3(0, 1.514, 0.05)
  return new THREE.Plane().setFromNormalAndCoplanarPoint(normal, point)
}

/** Clips the top 1.5 cm of upper_traps that otherwise pokes jaggedly through the back of the skull. */
export function napeClipPlane(): THREE.Plane {
  return new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.552)
}

/** Head origin (between the ears) in body space, metres. */
const ORIGIN = new THREE.Vector3(0, 1.612, 0.03)

type V3 = [number, number, number]
const ss = THREE.MathUtils.smoothstep

const ellipsoid = (p: V3, c: V3, r: V3) => {
  const x = (p[0] - c[0]) / r[0]
  const y = (p[1] - c[1]) / r[1]
  const z = (p[2] - c[2]) / r[2]
  const k0 = Math.hypot(x, y, z)
  const k1 = Math.hypot(x / r[0], y / r[1], z / r[2])
  return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1
}
const capsule = (p: V3, a: V3, b: V3, ra: number, rb: number) => {
  const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const q: V3 = [p[0] - a[0], p[1] - a[1], p[2] - a[2]]
  const t = Math.max(0, Math.min(1, (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)))
  return Math.hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) - (ra + (rb - ra) * t)
}
const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k)

/** Signed distance to the head, symmetric in x. +y up, +z face. */
function headSdf(x: number, y: number, z: number): number {
  const p: V3 = [Math.abs(x), y, z]
  // Skull and face mass.
  let d = ellipsoid(p, [0, 0.036, -0.012], [0.074, 0.078, 0.094])
  d = smin(d, ellipsoid(p, [0, 0.004, 0.03], [0.06, 0.078, 0.058]), 0.03)
  d = smin(d, ellipsoid(p, [0, -0.056, 0.032], [0.046, 0.052, 0.052]), 0.03)
  // Jaw line, chin, cheekbone.
  d = smin(d, capsule(p, [0.056, -0.012, -0.006], [0.05, -0.06, 0.0], 0.011, 0.011), 0.024)
  d = smin(d, capsule(p, [0.05, -0.06, 0.0], [0.014, -0.1, 0.066], 0.011, 0.012), 0.02)
  d = smin(d, ellipsoid(p, [0, -0.1, 0.07], [0.021, 0.015, 0.017]), 0.016)
  d = smin(d, capsule(p, [0.062, -0.016, 0.02], [0.037, -0.024, 0.07], 0.009, 0.011), 0.02)
  // Brow ridge, then the eye sockets below it.
  d = smin(d, capsule(p, [0.008, 0.017, 0.084], [0.046, 0.021, 0.062], 0.008, 0.007), 0.014)
  d = smax(d, -ellipsoid(p, [0.031, -0.001, 0.094], [0.018, 0.0115, 0.019]), 0.011)
  d = smin(d, ellipsoid(p, [0.0305, -0.002, 0.0665], [0.0145, 0.0125, 0.0125]), 0.003)
  // Nose.
  d = smin(d, capsule(p, [0, 0.012, 0.084], [0, -0.034, 0.104], 0.0065, 0.0085), 0.009)
  d = smin(d, ellipsoid(p, [0, -0.037, 0.104], [0.0095, 0.0085, 0.0105]), 0.006)
  d = smin(d, ellipsoid(p, [0.0115, -0.041, 0.092], [0.007, 0.007, 0.0095]), 0.005)
  // Mouth.
  d = smin(d, ellipsoid(p, [0, -0.0625, 0.079], [0.021, 0.0062, 0.0105]), 0.008)
  d = smin(d, ellipsoid(p, [0, -0.0735, 0.0775], [0.0175, 0.0068, 0.0105]), 0.007)
  d = smax(d, -ellipsoid(p, [0, -0.068, 0.093], [0.023, 0.0016, 0.008]), 0.003)
  // Ear: raised shell with a hollow.
  const ez = z + 0.016 + (y + 0.01) * 0.22
  d = smin(d, ellipsoid([p[0] + ez * 0.35, y, ez], [0.0745, -0.006, 0], [0.0115, 0.032, 0.0185]), 0.009)
  d = smax(d, -ellipsoid([p[0] + ez * 0.35, y, ez], [0.0875, -0.003, 0.002], [0.0065, 0.022, 0.0115]), 0.004)
  // Nape, so the skull runs into the neck.
  d = smin(d, capsule(p, [0.014, -0.02, -0.034], [0.014, -0.115, -0.036], 0.036, 0.038), 0.022)
  return d
}

/** Soft stroke around a polyline in the front (x, y) plane; 1 on the line. */
const stroke = (x: number, y: number, pts: [number, number, number][]) => {
  let best = 0
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay, aw] = pts[i]
    const [bx, by, bw] = pts[i + 1]
    const dx = bx - ax
    const dy = by - ay
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
    const w = aw + (bw - aw) * t
    const dist = Math.hypot(x - ax - dx * t, y - ay - dy * t)
    best = Math.max(best, 1 - ss(dist, w * 0.75, w * 1.25))
  }
  return best
}

/**
 * Painted detail for the plate: [ink, light, temporalis].
 * Ink = brows, lid lines, lips and nostrils; light = the blank eyes; the third channel is the
 * darker fan of the temporalis muscle (0..0.5), or 1 on the nape.
 */
function paintAt(x: number, y: number, z: number): V3 {
  const ax = Math.abs(x)
  let ink = 0
  let light = 0
  if (z > 0.03) {
    ink = Math.max(ink, stroke(ax, y, [[0.011, 0.0155, 0.003], [0.02, 0.0185, 0.0034], [0.032, 0.0205, 0.003], [0.042, 0.0192, 0.002], [0.051, 0.0155, 0.0009]]))
    const lidTop = 0.0048 * (1 - ((ax - 0.031) / 0.0135) ** 2)
    const inEye = Math.abs(ax - 0.031) < 0.0135
    if (inEye) {
      const v = y + 0.0025
      light = ss(lidTop - v, 0, 0.0008) * ss(v + lidTop * 0.8, 0, 0.0008)
    }
    ink = Math.max(ink, stroke(ax, y, [[0.0175, -0.004, 0.0009], [0.024, 0.0012, 0.0014], [0.032, 0.0026, 0.0017], [0.04, 0.0008, 0.0014], [0.0455, -0.003, 0.0009]]))
    ink = Math.max(ink, 0.55 * stroke(ax, y, [[0.021, -0.0052, 0.0006], [0.031, -0.0068, 0.0008], [0.042, -0.0048, 0.0006]]))
    ink = Math.max(ink, stroke(ax, y, [[0, -0.0675, 0.0019], [0.012, -0.0677, 0.0015], [0.022, -0.069, 0.0008]]))
    ink = Math.max(ink, 0.4 * ss(0.021 - ax, 0, 0.006) * ss(y + 0.0672, 0, 0.001) * ss(-0.0585 - ax * 0.12 - y, 0, 0.001))
    ink = Math.max(ink, 0.35 * stroke(ax, y, [[0, -0.0825, 0.0011], [0.009, -0.0815, 0.0006]]))
    ink = Math.max(ink, 0.85 * stroke(ax, y, [[0.0045, -0.0462, 0.0014], [0.0095, -0.0455, 0.0012]]))
  }
  // Ear contour and folds, drawn in the side plane.
  const ez = z + 0.016 + (y + 0.01) * 0.22
  if (ax > 0.066) {
    const rim = Math.hypot(ez / 0.02, (y + 0.006) / 0.0345)
    ink = Math.max(ink, 0.9 * (1 - ss(Math.abs(rim - 1), 0.02, 0.06)) * ss(0.009 - ez + Math.max(0, y - 0.012), 0, 0.004))
    const fold = Math.hypot((ez - 0.002) / 0.0125, (y + 0.002) / 0.0235)
    if (ez < 0.006 || y > 0.008) ink = Math.max(ink, 0.8 * (1 - ss(Math.abs(fold - 1), 0.04, 0.1)))
    ink = Math.max(ink, 0.6 * (1 - ss(Math.hypot((ez - 0.005) / 0.0055, (y + 0.006) / 0.011), 0.7, 1.1)))
  }
  // Back of the neck belongs to the trapezius (value 1 in the third channel).
  const nape = ss(-0.034 - y - 0.35 * Math.max(0, ax - 0.02), 0, 0.0008) * ss(-0.012 - z, 0, 0.0008)
  if (nape > 0.5) return [0, 0, 1]
  const tx = (z - 0.006) / 0.05
  const ty = (y - 0.042) / 0.04
  const r = (Math.abs(tx) ** 2.6 + Math.abs(ty) ** 2.6) ** (1 / 2.6)
  const clearOfEar = ss(Math.hypot(ez / 0.02, (y + 0.006) / 0.0345), 1.1, 1.2)
  const temporal = ax > 0.04 ? ss(1.05 - r, 0, 0.09) * ss(y, 0.004, 0.009) * clearOfEar : 0
  return [ink, light, temporal * 0.5]
}

/** Bald athletic head, ray-cast from a smooth distance field; `kasPaint` carries the drawn detail. */
export function sculptHead(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 720, 540)
  const pos = geo.getAttribute('position')
  const nor = geo.getAttribute('normal')
  const paint = new Float32Array(pos.count * 3)
  const e = 0.0006
  for (let i = 0; i < pos.count; i++) {
    const dx = pos.getX(i)
    const dy = pos.getY(i)
    const dz = pos.getZ(i)
    let r = 0.2
    for (let s = 0; s < 60; s++) {
      const d = headSdf(dx * r, dy * r, dz * r)
      if (d < 0.00004) break
      r -= d * 0.7
    }
    const x = dx * r
    const y = dy * r
    const z = dz * r
    const nx = headSdf(x + e, y, z) - headSdf(x - e, y, z)
    const ny = headSdf(x, y + e, z) - headSdf(x, y - e, z)
    const nz = headSdf(x, y, z + e) - headSdf(x, y, z - e)
    const l = Math.hypot(nx, ny, nz) || 1
    pos.setXYZ(i, x + ORIGIN.x, y + ORIGIN.y, z + ORIGIN.z)
    nor.setXYZ(i, nx / l, ny / l, nz / l)
    paint.set(paintAt(x, y, z), i * 3)
  }
  geo.setAttribute('kasPaint', new THREE.BufferAttribute(paint, 3))
  return geo
}
