// Posing helpers and gym equipment shared by the moves. He faces +z, left hand is +x, the floor is y = 0. Metres and degrees.
import * as THREE from 'three'
import { V, Q, X, Y, Z, mix, between, reach } from './body.js'
import { steel, rubber, pad, wood } from './scene.js'
export { V, Q, X, Y, Z, mix }
export const rad = (d) => (d * Math.PI) / 180
export const lerp = (a, b, t) => a + (b - a) * t
const SIDES = [['L', 1], ['R', -1]]
export const both = (f) => SIDES.forEach(([s, k]) => f(s, k))
const T0 = (b, a, c) => b[c].head.clone().sub(b[a].head).normalize()

/** Hips at `hip` (default standing), trunk leaning forward by `lean`, spine bent forward by a further `curl`, head by `head`. */
export function trunk(p, { hip, lean = 0, curl = 0, head = null, turn } = {}) {
  p.rootPos = hip ?? p.b.root.head.clone()
  const base = Q(X, lean); if (turn) base.premultiply(turn)
  p.set('root', base)
  const ax = X.clone().applyQuaternion(base)
  for (const n of ['spine05', 'spine04', 'spine03', 'spine02', 'spine01']) p.turn(n, Q(ax, curl / 5))
  const h = head ?? -(lean + curl) * 0.75
  for (const n of ['neck01', 'neck02', 'neck03', 'head']) p.turn(n, Q(ax, h / 4))
  p.solve()
}
/** Plants a foot: ankle position, toes turned out, heel lifted by `up` (toes stay flat when `flat`). */
export function leg(p, s, k, { ankle, out = 8, up = 0, knee, flat = false } = {}) {
  const b = p.b, n = (x) => `${x}.${s}`, target = ankle ?? b[n('foot')].head.clone()
  const turn = Q(Y, out * k), pole = knee ?? V(0, 0, 1).applyQuaternion(turn)
  const d0 = T0(b, n('upperleg01'), n('foot')), r = reach(p, [n('upperleg01'), n('lowerleg01'), n('foot')], target, pole, Z.clone().cross(d0).normalize())
  const f = turn.clone().multiply(Q(X, up)); p.set(n('foot'), f)
  if (flat) for (let i = 1; i <= 5; i++) p.set(`toe${i}-1.${s}`, turn)
  p.solve(); return r
}
/** Ankle position when the foot turns on its ball. `ball` is where the ball of the foot touches. */
export function onBall(p, s, ball, up) {
  const b = p.b, a = b[`foot.${s}`].head, t = b[`toe2-1.${s}`].head, off = V(a.x - t.x, a.y, a.z - t.z)
  return off.applyQuaternion(Q(X, up)).add(ball)
}
const handInfo = (b, s) => {
  const w = b[`wrist.${s}`].head, f = b[`finger3-1.${s}`].head.clone().sub(w).normalize(), l = b[`finger5-1.${s}`].head.clone().sub(b[`finger2-1.${s}`].head)
  l.addScaledVector(f, -l.dot(f)).normalize(); const p = l.clone().cross(f); const sign = p.y < 0 ? 1 : -1; p.multiplyScalar(sign)
  return { w, f, l, p, sign, len: b[`finger3-1.${s}`].head.distanceTo(w) }
}
/** Puts a hand on something: `at` is the middle of the grip, `f` where the knuckles point, `palm` where the palm faces. */
export function hand(p, s, k, { at, f, palm, pole, fist = 1, r = 0.018, open = false, shrug = 0 }) {
  const b = p.b, n = (x) => `${x}.${s}`, h = handInfo(b, s)
  f = f.clone().normalize(); palm = palm.clone().addScaledVector(f, -palm.dot(f)).normalize()
  const l = f.clone().cross(palm).multiplyScalar(h.sign), q = between(h.l, h.f, l, f)
  const wrist = at.clone().addScaledVector(f, open ? 0 : -h.len * 0.86).addScaledVector(palm, open ? 0 : -(r + 0.016))
  const arm = [n('upperarm01'), n('lowerarm01'), n('wrist')], d0 = T0(b, n('upperarm01'), n('wrist')), hinge0 = Z.clone().negate().cross(d0).normalize()
  let R = reach(p, arm, wrist, pole, hinge0)
  // The collar bone goes along when the arm is lifted or reaches forward
  const up = R.mid.clone().sub(p.b[arm[0]].p).normalize(), body = Y.clone().applyQuaternion(b.spine01.q), front = Z.clone().applyQuaternion(b.spine01.q)
  const lift = Math.max(0, Math.acos(Math.max(-1, Math.min(1, -up.dot(body)))) * 57.3 - 50) / 130, fwd = up.dot(front)
  delete p.world[arm[0]]; delete p.world[arm[1]]
  p.turn(n('clavicle'), Q(front, (24 * lift + shrug) * k).multiply(Q(body, -9 * fwd * k))); p.turn(n('shoulder01'), Q(front, 12 * lift * k)); p.solve()
  R = reach(p, arm, wrist, pole, hinge0); p.solve()
  // Spread the turn of the hand along the forearm
  const fore = b[arm[1]].q.clone(), axis = R.end.clone().sub(R.mid).normalize(), rel = q.clone().multiply(fore.clone().invert())
  const tw = new THREE.Quaternion(axis.x, axis.y, axis.z, 0), dot = rel.x * axis.x + rel.y * axis.y + rel.z * axis.z
  tw.set(axis.x * dot, axis.y * dot, axis.z * dot, rel.w).normalize(); if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w)
  const part = (t) => new THREE.Quaternion().slerp(tw, t).multiply(fore)
  p.set(arm[1], part(0.25)); p.set(n('lowerarm02'), part(0.65)); p.set(n('wrist'), q); p.solve()
  // Fingers close around the handle
  const side = l.clone().multiplyScalar(h.sign), curl = (name, deg, ax = side) => p.turn(name, Q(ax, deg * fist))
  for (let i = 2; i <= 5; i++) { curl(`finger${i}-1.${s}`, open ? 4 : 62); curl(`finger${i}-2.${s}`, open ? 6 : 88); curl(`finger${i}-3.${s}`, open ? 4 : 48) }
  // The thumb goes round the other side and rests on the fingers
  if (!open) [[0.35, 0.8, -0.5], [0.75, 0.6, 0.15], [0.95, 0, 0.35]].forEach(([a, c, e], i) => {
    const B = b[`finger1-${i + 1}.${s}`], rest = B.tail.clone().sub(B.head).normalize().applyQuaternion(q), to = f.clone().multiplyScalar(a).addScaledVector(palm, c).addScaledVector(l, e).normalize()
    p.set(B.name, new THREE.Quaternion().setFromUnitVectors(rest, rest.clone().lerp(to, fist).normalize()).multiply(q))
  })
  p.solve()
  return { axis: l, miss: R.miss, elbow: R.mid }
}

const cyl = (r, len, mat, seg = 48) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat); m.rotation.z = Math.PI / 2; const g = new THREE.Group(); g.add(m); return g }
export const box = (w, h, d, mat = pad) => new THREE.Mesh(new RoundedBox(w, h, d), mat)
class RoundedBox extends THREE.ExtrudeGeometry {
  constructor(w, h, d, r = Math.min(0.02, w / 4, h / 4, d / 4)) {
    const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r
    s.absarc(x - 0, y, r * 0.99, 0, Math.PI / 2).absarc(-x, y, r * 0.99, Math.PI / 2, Math.PI).absarc(-x, -y, r * 0.99, Math.PI, 1.5 * Math.PI).absarc(x, -y, r * 0.99, 1.5 * Math.PI, 2 * Math.PI)
    super(s, { depth: d - 2 * r, bevelSize: 0, bevelThickness: r * 0.99, bevelSegments: 3, curveSegments: 6 }); this.translate(0, 0, -(d - 2 * r) / 2)
  }
}
/** Equipment lies along x with its middle at the origin. */
export function dumbbell(r = 0.052) {
  const g = new THREE.Group(); g.add(cyl(0.014, 0.3, steel))
  for (const k of [1, -1]) for (const [x, rr, w] of [[0.082, r * 0.92, 0.024], [0.108, r, 0.026], [0.133, r * 0.86, 0.02]]) { const c = cyl(rr, w, rubber); c.position.x = k * x; g.add(c) }
  return g
}
export function barbell(r = 0.2, len = 2) {
  const g = new THREE.Group(); g.add(cyl(0.014, len, steel))
  for (const k of [1, -1]) { for (const [x, rr, w] of [[0.7, r, 0.045], [0.75, r * 0.8, 0.035]]) { const c = cyl(rr, w, rubber, 72); c.position.x = k * x; g.add(c); const e = cyl(rr * 0.28, w + 0.004, steel); e.position.x = k * x; g.add(e) } const s = cyl(0.025, 0.3, steel); s.position.x = k * 0.85; g.add(s) }
  return g
}
export function bar(len = 1.4, r = 0.016) { return cyl(r, len, steel) }
export const block = (w, h, d) => { const b = box(w, h, d, wood); b.position.y = h / 2; return b }
export function post(x, z, h) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.06), rubber); m.position.set(x, h / 2, z); return m }
/** Moves a piece of equipment so that its long axis lies along `axis`. */
export function place(o, at, axis = X) { o.position.copy(at); o.quaternion.setFromUnitVectors(X, axis.clone().normalize()) }
