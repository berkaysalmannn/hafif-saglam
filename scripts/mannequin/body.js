// The mannequin: MakeHuman's CC0 body, posed by world-space rotations, smoothed with delta mush and subdivided once.
import * as THREE from 'three'
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
export const Q = (axis, deg) => new THREE.Quaternion().setFromAxisAngle(axis, (deg * Math.PI) / 180)
export const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1)
export const mix = (a, b, t) => a.clone().lerp(b, t)
const SCALE = 0.1

export async function loadBody(base) {
  const text = (f) => fetch(base + f).then((r) => r.text())
  const [obj, skel, weights, ...targets] = await Promise.all(['base.obj', 'default.mhskel', 'default_weights.mhw',
    'caucasian-male-young.target', 'universal-male-young-maxmuscle-averageweight.target', 'male-young-maxmuscle-averageweight-idealproportions.target'].map(text))
  const pos = [], groups = {}
  let g = ''
  for (const l of obj.split('\n')) {
    const p = l.trim().split(/\s+/)
    if (p[0] === 'v') pos.push(+p[1], +p[2], +p[3])
    else if (p[0] === 'g') g = p[1]
    else if (p[0] === 'f') (groups[g] ??= []).push(p.slice(1).map((x) => parseInt(x) - 1))
  }
  targets.forEach((t, k) => {
    for (const l of t.split('\n')) {
      if (!l || l[0] === '#') continue
      const [i, x, y, z] = l.trim().split(/\s+/).map(Number)
      const s = [1, 1.12, 1][k]
      pos[i * 3] += x * s; pos[i * 3 + 1] += y * s; pos[i * 3 + 2] += z * s
    }
  })
  let floor = Infinity
  for (const f of groups.body) for (const i of f) floor = Math.min(floor, pos[i * 3 + 1])
  for (let i = 0; i < pos.length; i += 3) { pos[i] *= SCALE; pos[i + 1] = (pos[i + 1] - floor) * SCALE; pos[i + 2] *= SCALE }
  const S = JSON.parse(skel), joint = (n) => {
    const c = V(); for (const i of S.joints[n]) c.add(V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])); return c.divideScalar(S.joints[n].length)
  }
  const bones = {}, order = []
  const add = (n) => { if (bones[n]) return; const b = S.bones[n]; if (b.parent) add(b.parent); bones[n] = { name: n, parent: b.parent, head: joint(b.head), tail: joint(b.tail), q: new THREE.Quaternion(), p: V() }; order.push(n) }
  Object.keys(S.bones).forEach(add)
  // Keep the body and the tights (cut down to shorts)
  const top = bones['upperleg01.L'].head.y + 0.085, low = mix(bones['upperleg01.L'].head, bones['lowerleg01.L'].head, 0.5).y
  // Whole faces give a jagged hem, so the material cuts the exact line (see cloth in scene.js)
  const shorts = groups['helper-tights'].filter((f) => f.every((i) => pos[i * 3 + 1] < top + 0.05 && pos[i * 3 + 1] > low - 0.08))
  const eyes = [...groups['helper-l-eye'], ...groups['helper-r-eye']]
  return { body: mesh([...groups.body, ...eyes], pos, weights), shorts: mesh(shorts, pos, weights, 0.011), bones, order, hem: [low, top] }

  function mesh(faces, pos, weights, puff = 0) {
    const map = new Map(), ids = []
    const F = faces.map((f) => [...new Set(f)].map((i) => { if (!map.has(i)) { map.set(i, ids.length); ids.push(i) } return map.get(i) }))
    const n = ids.length, rest = new Float32Array(n * 3)
    ids.forEach((i, k) => rest.set([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], k * 3))
    const w = Array.from({ length: n }, () => [])
    for (const [b, list] of Object.entries(JSON.parse(weights).weights)) for (const [i, x] of list) if (map.has(i)) w[map.get(i)].push([b, x])
    for (const l of w) { const s = l.reduce((a, x) => a + x[1], 0) || 1; for (const x of l) x[1] /= s; if (!l.length) l.push(['root', 1]) }
    const near = Array.from({ length: n }, () => new Set())
    for (const f of F) f.forEach((a, k) => { const b = f[(k + 1) % f.length]; near[a].add(b); near[b].add(a) })
    if (puff) { const N = normals(F, rest); for (let i = 0; i < n * 3; i++) rest[i] += N[i] * puff }
    const m = { F, n, rest, w, near: near.map((s) => [...s]), sub: subdivide(F, n) }
    m.iter = puff ? 6 : 8
    m.delta = mushDelta(m)
    // Stronger muscle relief on the trunk and limbs; the face, hands and feet stay as they are.
    if (!puff) {
      const plain = m.w.map((l) => l.reduce((a, [b, x]) => a + (/^(spine|clavicle|shoulder|upperarm|lowerarm01|upperleg|lowerleg|breast|pelvis)/.test(b) ? x : 0), 0))
      for (let i = 0; i < n * 3; i += 3) m.delta[i] *= 1 + 1.1 * plain[i / 3]
    }
    return m
  }
}
function normals(F, p) {
  const N = new Float32Array(p.length)
  for (const f of F) for (let k = 0; k < f.length; k++) {
    const a = f[k] * 3, b = f[(k + 1) % f.length] * 3, c = f[(k + f.length - 1) % f.length] * 3
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
    N[a] += uy * vz - uz * vy; N[a + 1] += uz * vx - ux * vz; N[a + 2] += ux * vy - uy * vx
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l }
  return N
}
function smooth(m, p) {
  let a = p.slice(), b = new Float32Array(p.length)
  for (let it = 0; it < m.iter; it++) {
    for (let i = 0; i < m.n; i++) {
      let x = 0, y = 0, z = 0; const l = m.near[i]
      for (const j of l) { x += a[j * 3]; y += a[j * 3 + 1]; z += a[j * 3 + 2] }
      const k = l.length || 1
      b[i * 3] = (a[i * 3] + x / k) / 2; b[i * 3 + 1] = (a[i * 3 + 1] + y / k) / 2; b[i * 3 + 2] = (a[i * 3 + 2] + z / k) / 2
    }
    [a, b] = [b, a]
  }
  return a
}
function frame(m, s, N, i, out) {
  const j = m.near[i][0] ?? i, n = out.n.fromArray(N, i * 3)
  out.t.set(s[j * 3] - s[i * 3], s[j * 3 + 1] - s[i * 3 + 1], s[j * 3 + 2] - s[i * 3 + 2]); out.t.addScaledVector(n, -out.t.dot(n)).normalize()
  out.b.crossVectors(n, out.t)
}
const fr = { n: V(), t: V(), b: V() }, d = V()
function mushDelta(m) {
  const s = smooth(m, m.rest), N = normals(m.F, s), D = new Float32Array(m.n * 3)
  for (let i = 0; i < m.n; i++) { frame(m, s, N, i, fr); d.set(m.rest[i * 3] - s[i * 3], m.rest[i * 3 + 1] - s[i * 3 + 1], m.rest[i * 3 + 2] - s[i * 3 + 2]); D.set([d.dot(fr.n), d.dot(fr.t), d.dot(fr.b)], i * 3) }
  return D
}
/** One Catmull-Clark step as a list of stencils, so it can run again for every pose. */
function subdivide(F, n) {
  const st = Array.from({ length: n }, () => new Map()), edges = new Map(), quads = [], fp = []
  const add = (m, i, w) => m.set(i, (m.get(i) ?? 0) + w)
  const facesOf = Array.from({ length: n }, () => []), edgesOf = Array.from({ length: n }, () => [])
  F.forEach((f) => { const m = new Map(); f.forEach((i) => add(m, i, 1 / f.length)); fp.push(st.length); st.push(m) })
  F.forEach((f, k) => f.forEach((a, q) => { facesOf[a].push(k); const b = f[(q + 1) % f.length], key = Math.min(a, b) * 1e6 + Math.max(a, b); if (!edges.has(key)) { edges.set(key, { a, b, f: [] }); } edges.get(key).f.push(k) }))
  for (const e of edges.values()) {
    const m = new Map()
    if (e.f.length === 2) { add(m, e.a, 0.25); add(m, e.b, 0.25); for (const k of e.f) for (const i of F[k]) add(m, i, 0.25 / F[k].length) } else { add(m, e.a, 0.5); add(m, e.b, 0.5) }
    e.i = st.length; st.push(m); edgesOf[e.a].push(e); edgesOf[e.b].push(e)
  }
  for (let v = 0; v < n; v++) {
    const E = edgesOf[v], k = E.length, m = st[v], border = E.filter((e) => e.f.length !== 2)
    if (border.length) { add(m, v, 0.75); for (const e of border) add(m, e.a === v ? e.b : e.a, 0.25 / border.length); continue }
    add(m, v, (k - 3) / k)
    for (const f of facesOf[v]) for (const i of F[f]) add(m, i, 1 / (k * k * F[f].length))
    for (const e of E) { add(m, e.a, 1 / (k * k)); add(m, e.b, 1 / (k * k)) }
  }
  F.forEach((f, k) => f.forEach((a, q) => { const key = (x, y) => edges.get(Math.min(x, y) * 1e6 + Math.max(x, y)).i; const p = f[(q + f.length - 1) % f.length], b = f[(q + 1) % f.length]; quads.push(a, key(a, b), fp[k], a, fp[k], key(p, a)) }))
  return { st: st.map((m) => [...m]), index: quads }
}
export function refine(m, p) {
  const out = new Float32Array(m.sub.st.length * 3)
  m.sub.st.forEach((s, i) => { let x = 0, y = 0, z = 0; for (const [j, w] of s) { x += p[j * 3] * w; y += p[j * 3 + 1] * w; z += p[j * 3 + 2] * w } out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z })
  return out
}
export function deform(m, bones) {
  const p = new Float32Array(m.n * 3), v = V(), o = V()
  for (let i = 0; i < m.n; i++) {
    o.set(0, 0, 0)
    for (const [b, w] of m.w[i]) { const B = bones[b]; v.set(m.rest[i * 3], m.rest[i * 3 + 1], m.rest[i * 3 + 2]).sub(B.head).applyQuaternion(B.q).add(B.p); o.addScaledVector(v, w) }
    o.toArray(p, i * 3)
  }
  const s = smooth(m, p), N = normals(m.F, s)
  for (let i = 0; i < m.n; i++) { frame(m, s, N, i, fr); const D = m.delta; for (const c of [0, 1, 2]) { const k = 'xyz'[c]; p[i * 3 + c] = s[i * 3 + c] + fr.n[k] * D[i * 3] + fr.t[k] * D[i * 3 + 1] + fr.b[k] * D[i * 3 + 2] } }
  return refine(m, p)
}

/** Poses the bones. Every rotation is a world rotation away from the rest pose; children follow their parent. */
export class Pose {
  constructor(bones, order) { this.b = bones; this.order = order; this.reset() }
  reset() { this.extra = {}; this.world = {}; this.rootPos = this.b.root.head.clone(); this.solve() }
  solve() {
    for (const n of this.order) {
      const B = this.b[n], P = B.parent && this.b[B.parent]
      if (P) { B.p.copy(B.head).sub(P.head).applyQuaternion(P.q).add(P.p); B.q.copy(P.q) } else { B.p.copy(this.rootPos); B.q.identity() }
      if (this.extra[n]) B.q.premultiply(this.extra[n])
      if (this.world[n]) B.q.copy(this.world[n])
    }
  }
  /** Turns a bone further than its parent, about a world axis. */
  turn(n, q) { this.extra[n] = q.clone(); }
  set(n, q) { this.world[n] = q.clone() }
}
const basis = (dir, side) => { const x = dir.clone().normalize(), z = side.clone().addScaledVector(x, -side.dot(x)).normalize(), y = z.clone().cross(x); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)) }
export const between = (d0, s0, d1, s1) => basis(d1, s1).multiply(basis(d0, s0).invert())
/** Two-bone reach. `pole` is the direction the elbow or knee points to; `hinge0` is the joint's axis in the rest pose. */
export function reach(pose, [a, b, c], target, pole, hinge0, lowerExtra) {
  const { b: B } = pose, A = B[a].p, l1 = B[a].head.distanceTo(B[b].head), l2 = B[b].head.distanceTo(B[c].head)
  const to = target.clone().sub(A), len = Math.min(to.length(), (l1 + l2) * 0.9995), dir = to.normalize()
  const cos = (l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), h = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize()
  const mid = A.clone().addScaledVector(dir, l1 * cos).addScaledVector(h, l1 * Math.sqrt(Math.max(0, 1 - cos * cos)))
  const end = A.clone().addScaledVector(dir, len), hinge = h.clone().cross(dir).normalize()
  const d1 = B[b].head.clone().sub(B[a].head), d2 = B[c].head.clone().sub(B[b].head)
  pose.set(a, between(d1, hinge0, mid.clone().sub(A), hinge)); pose.set(b, between(d2, hinge0, end.clone().sub(mid), hinge))
  lowerExtra?.(pose.world[b], end.clone().sub(mid).normalize())
  return { mid, end, miss: end.distanceTo(target) }
}
