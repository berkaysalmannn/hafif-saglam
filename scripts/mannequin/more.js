// More exercises, same shape as moves.js.
import * as THREE from 'three'
import { V, Q, X, Y, mix, rad, lerp, both, trunk, leg, onBall, hand, dumbbell, barbell, bar, block, box, post, place } from './kit.js'
import { hang } from './moves.js'
import { steel } from './scene.js'
export const joint = (p, n) => p.b[n].p
export const limb = (p, a, b) => p.b[a].head.distanceTo(p.b[b].head)
export const armOf = (p, S) => limb(p, `upperarm01.${S}`, `lowerarm01.${S}`) + limb(p, `lowerarm01.${S}`, `wrist.${S}`)
export const legOf = (p, S) => limb(p, `upperleg01.${S}`, `lowerleg01.${S}`) + limb(p, `lowerleg01.${S}`, `foot.${S}`)
export const shoulder = (p, S) => joint(p, `upperarm01.${S}`)
export const pair = (g, r) => { g.L = dumbbell(r); g.R = dumbbell(r); g.add(g.L, g.R) }
export const stand = (p, o = {}) => { trunk(p, o); both((S, k) => leg(p, S, k, o.leg)) }
/** A bench: seat at y = 0.43 and a back rest that follows the back at `lean`. */
export function bench(g) { g.seat = box(0.32, 0.08, 0.42); g.back = box(0.3, 0.8, 0.07); g.leg = box(0.1, 0.36, 0.5); g.leg.position.set(0, 0.18, -0.12); g.seat.position.set(0, 0.4, 0); g.add(g.seat, g.back, g.leg) }
export function sit(p, g, lean) {
  const B = p.b, hip = V(0, 0.545, -0.05), R = Q(X, lean)
  trunk(p, { hip, lean, head: -lean * 0.2 })
  g.back.quaternion.copy(R); g.back.position.copy(V(0, 0.33, B.spine01.head.z - 0.165 - B.root.head.z).applyQuaternion(R).add(hip))
  both((S, k) => leg(p, S, k, { ankle: V(k * 0.2, B[`foot.${S}`].head.y, 0.42), out: 14, knee: V(k * 0.3, 1, 1) }))
}
/** Lying on the back with the shoulder blades at `at`. */
export function lie(p, at, a = -90, head = 4) { const B = p.b, c = V(0, B['upperarm01.L'].head.y, B.spine01.head.z - 0.09); trunk(p, { hip: B.root.head.clone().sub(c).applyQuaternion(Q(X, a)).add(at), lean: a, head }) }
export const cable = () => new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 8), steel)
export const pull = (c, a, b) => { c.position.copy(mix(a, b, 0.5)); c.scale.y = a.distanceTo(b); c.quaternion.setFromUnitVectors(Y, b.clone().sub(a).normalize()) }

export const MORE = {
  incline_dumbbell_press: {
    hot: ['chest'], warm: ['delts'], cam: { from: [3.3, 1.5, 3.4], at: [0, 0.75, -0.05], fov: 24 }, setup(g) { bench(g); pair(g, 0.06) },
    pose(p, s, g) { sit(p, g, -52); both((S, k) => { const sh = shoulder(p, S), at = V(lerp(sh.x + k * 0.19, sh.x - k * 0.06, s), lerp(sh.y + 0.1, sh.y + armOf(p, S) + 0.07, s), lerp(sh.z + 0.12, sh.z + 0.06, s)); hand(p, S, k, { at, f: V(0, 1, 0), palm: V(0, 0, 1), pole: V(k, -0.8, 0.3) }); place(g[S], at) }) },
  },
  incline_bench_press: {
    hot: ['chest'], warm: ['delts', 'triceps'], cam: { from: [3.0, 1.45, 4.0], at: [0, 0.78, 0], fov: 26 }, setup(g) { bench(g); g.b = barbell(0.18); g.add(g.b) },
    pose(p, s, g) { sit(p, g, -52); const sh = shoulder(p, 'L'), at = V(0, lerp(sh.y + 0.05, sh.y + armOf(p, 'L') + 0.03, s), lerp(sh.z + 0.17, sh.z + 0.06, s)); place(g.b, at); both((S, k) => hand(p, S, k, { at: at.clone().add(V(k * 0.36)), f: V(0, 1, 0), palm: V(0, 0, 1), pole: V(k, -0.8, 0.3), r: 0.016 })) },
  },
  dumbbell_shoulder_press: {
    hot: ['delts'], warm: ['triceps'], cam: { from: [2.3, 1.4, 4.1], at: [0, 0.84, 0], fov: 28 }, setup(g) { bench(g); pair(g, 0.06) },
    pose(p, s, g) { sit(p, g, -8); both((S, k) => { const sh = shoulder(p, S), at = V(lerp(sh.x + k * 0.17, sh.x - k * 0.05, s), lerp(sh.y + 0.13, sh.y + armOf(p, S) + 0.17, s), sh.z + 0.05); hand(p, S, k, { at, f: V(0, 1, 0), palm: V(0, 0, 1), pole: V(k, -0.7, 0.25) }); place(g[S], at) }) },
  },
  dumbbell_fly: {
    hot: ['chest'], cam: { from: [2.2, 1.9, 3.6], at: [0, 0.6, -0.1], fov: 25 },
    setup(g) { const b = box(0.3, 0.09, 1.25); b.position.set(0, 0.4, -0.32); g.add(b); for (const z of [0.1, -0.75]) { const l = box(0.24, 0.36, 0.06); l.position.set(0, 0.18, z); g.add(l) } pair(g) },
    pose(p, s, g) {
      lie(p, V(0, 0.445, -0.42)); both((S, k) => leg(p, S, k, { ankle: V(k * 0.26, p.b[`foot.${S}`].head.y, 0.52), out: 18, knee: V(k * 0.3, 1, 0.6) }))
      const a = rad(lerp(82, 6, s)), d = Math.sin(a), u = Math.cos(a); both((S, k) => { const f = V(k * d, u, 0), at = shoulder(p, S).clone().addScaledVector(f, armOf(p, S) * lerp(0.93, 0.99, s) + 0.05).add(V(0, 0, 0.05)); const h = hand(p, S, k, { at, f: V(k * d, u + 0.25 * d, 0), palm: V(-k * u, d, 0), pole: V(k * u, -d, 0) }); place(g[S], at, h.axis) })
    },
  },
  leg_press: {
    hot: ['quads'], warm: ['glutes'], cam: { from: [4.4, 1.4, 1.2], at: [0, 0.72, 0.2], fov: 27 },
    setup(g) {
      g.pad = box(0.42, 0.85, 0.09); g.seat = box(0.42, 0.09, 0.34); g.base = box(0.5, 0.2, 0.9); g.base.position.set(0, 0.1, -0.7); g.sled = new THREE.Group(); const f = box(0.62, 0.55, 0.05); g.sled.add(f); g.add(g.pad, g.seat, g.base, g.sled)
      for (const k of [1, -1]) { const w = barbell(0.17, 0.1); w.children.filter((c) => c.position.x < 0.6).forEach((c) => w.remove(c)); w.position.set(k * 0.36 - 0.7, 0, 0.1); g.sled.add(w); const r = bar(1.9, 0.02); place(r, V(k * 0.36, 0.72, 0.55), V(0, 1, 1)); r.position.set(k * 0.36, 1.08, 0.52); g.add(r, post(k * 0.36, 1.08, 1.66)) }
    },
    pose(p, s, g) {
      const B = p.b, a = -48, R = Q(X, a), hip = V(0, 0.42, -0.42), n = V(0, 1, 1).normalize(); trunk(p, { hip, lean: a, head: 22 })
      g.pad.quaternion.copy(R); g.pad.position.copy(V(0, 0.33, B.spine01.head.z - 0.175 - B.root.head.z).applyQuaternion(R).add(hip)); g.seat.position.set(0, 0.27, -0.33)
      const th = joint(p, 'upperleg01.L'), d = legOf(p, 'L') * lerp(0.97, 0.6, s), c = V(0, th.y, th.z).addScaledVector(n, d), h = B['foot.L'].head.y
      both((S, k) => leg(p, S, k, { ankle: c.clone().add(V(k * 0.15)), out: 0, up: -135, knee: V(k * 0.18, 1, -1) }))
      g.sled.quaternion.copy(Q(X, -45)); g.sled.position.copy(c).addScaledVector(n, h + 0.025).add(V(0, 0.05, -0.05))
      both((S, k) => hand(p, S, k, { at: V(k * 0.3, 0.33, -0.3), f: V(0, -0.5, 1), palm: V(0, -1, -0.5), pole: V(k, 0.1, -0.8), fist: 0.7 }))
    },
  },
  inverted_row: {
    hot: ['lats', 'traps'], warm: ['biceps', 'delts'], cam: { from: [3.4, 1.7, -2.9], at: [0, 0.55, -0.62], fov: 25, key: [2.4, 3.6, -2.4] },
    setup(g) { const b = bar(1.5); b.position.set(0, 1.08, -1); g.add(b, post(0.72, -1, 1.12), post(-0.72, -1, 1.12)) },
    pose(p, s) {
      const B = p.b, sh = B['upperarm01.L'].head, H = V(0, 0, B['foot.L'].head.z - 0.05), D = sh.y, y = lerp(1.08 - Math.sqrt((armOf(p, 'L') + 0.1) ** 2 - 0.07), 1.08 - 0.18, s), a = Math.asin(y / D) * 57.3 - 90, R = Q(X, a), go = (v) => v.clone().sub(H).applyQuaternion(R).add(V(0, 0, 0.1))
      trunk(p, { hip: go(B.root.head), lean: a, head: 8 }); both((S, k) => leg(p, S, k, { ankle: go(B[`foot.${S}`].head), up: a, out: 0, knee: V(0, 1, 0.3) }))
      both((S, k) => hand(p, S, k, { at: V(k * 0.32, 1.08, -1), f: V(0, 1, 0), palm: V(0, 0, 1), pole: V(k * 0.8, -1, 0.1), r: 0.016 }))
    },
  },
  rear_delt_fly: {
    hot: ['delts'], warm: ['traps'], cam: { from: [2.4, 1.9, -3.9], at: [0, 0.8, 0.1], fov: 25, key: [2, 3.8, -2.4] }, setup: (g) => pair(g),
    pose(p, s, g) {
      const h = p.b.root.head; trunk(p, { hip: V(0, h.y - 0.08, h.z - 0.25), lean: 68, head: -22 }); both((S, k) => leg(p, S, k, { out: 6 }))
      const a = rad(lerp(4, 84, s)), d = Math.sin(a), u = Math.cos(a); both((S, k) => { const f = V(k * d, -u, 0), at = shoulder(p, S).clone().addScaledVector(f, armOf(p, S) * 0.96 + 0.05); const r = hand(p, S, k, { at, f, palm: V(-k * u, -d, 0), pole: V(k * u, d, 0) }); place(g[S], at, r.axis) })
    },
  },
  dumbbell_row: {
    hot: ['lats'], warm: ['traps', 'biceps'], cam: { from: [-3.9, 1.6, -1.6], at: [0, 0.72, 0.12], fov: 24, key: [-2.6, 3.6, -1.4] },
    setup(g) { const b = box(0.34, 0.08, 0.95); b.position.set(0.12, 0.44, 0.64); g.add(b); for (const z of [0.4, 1.1]) { const l = box(0.26, 0.4, 0.06); l.position.set(0.12, 0.2, z); g.add(l) } g.R = dumbbell(0.065); g.add(g.R) },
    pose(p, s, g) {
      const h = p.b.root.head; trunk(p, { hip: V(0, h.y - 0.1, h.z - 0.22), lean: 66, head: -26 }); leg(p, 'L', 1, { out: 6 }); leg(p, 'R', -1, { ankle: p.b['foot.R'].head.clone().add(V(-0.05, 0, -0.18)), out: 10 })
      const sl = shoulder(p, 'L'); hand(p, 'L', 1, { at: V(sl.x - 0.02, 0.515, sl.z + 0.1), f: V(0, 0, 1), palm: V(0, -1, 0), pole: V(1, 0, -0.5), open: true })
      const sh = shoulder(p, 'R'), l = armOf(p, 'R') + 0.05, at = V(sh.x - 0.07, lerp(sh.y - l, sh.y - 0.2, s), lerp(sh.z + 0.02, sh.z - 0.24, s)); const r = hand(p, 'R', -1, { at, f: V(0, -1, 0.12 * s), palm: V(1), pole: V(-0.15, 0.4, -1) }); place(g.R, at, r.axis)
    },
  },
  overhead_triceps_extension: {
    hot: ['triceps'], cam: { from: [4.0, 1.5, -1.9], at: [0, 1.14, 0], fov: 30, key: [2.6, 3.8, -1.2] }, setup(g) { g.d = dumbbell(0.065); g.add(g.d) },
    pose(p, s, g) {
      stand(p, { head: 4 }); const sh = shoulder(p, 'L'), l1 = limb(p, 'upperarm01.L', 'lowerarm01.L'), l2 = limb(p, 'lowerarm01.L', 'wrist.L') + 0.07, a = rad(lerp(118, 12, s)), y = sh.y + l1 * 0.98 + 0.06, z = sh.z + 0.05, c = V(0, y + Math.cos(a) * l2, z - Math.sin(a) * l2)
      place(g.d, c.clone().add(V(0, -0.045, 0)), Y); both((S, k) => hand(p, S, k, { at: c.clone().add(V(k * 0.052)), f: V(-k * 0.25, Math.cos(a) + 0.1, -Math.sin(a)), palm: V(-k, 0.1, 0), pole: V(k * 0.3, 1, 0.55), fist: 0.35, r: 0.012 }))
    },
  },
  seated_calf_raise: {
    hot: ['calves'], cam: { from: [4.0, 0.9, 0.2], at: [0, 0.68, 0.1], fov: 23, key: [2.8, 3.2, 0.4] },
    setup(g) { const b = box(0.5, 0.08, 0.36); b.position.set(0, 0.45, -0.12); const l = box(0.4, 0.41, 0.28); l.position.set(0, 0.205, -0.14); g.add(b, l, block(0.6, 0.1, 0.24)); g.children[2].position.z = 0.53; pair(g, 0.065) },
    pose(p, s, g) {
      trunk(p, { hip: V(0, 0.595, -0.1), lean: 4 }); const up = lerp(-20, 36, s)
      both((S, k) => { leg(p, S, k, { ankle: onBall(p, S, V(k * 0.12, 0.1, 0.45), up), up, out: 0, flat: true, knee: V(k * 0.05, 1, 0.4) }); const kn = joint(p, `lowerleg01.${S}`), th = joint(p, `upperleg01.${S}`), at = mix(kn, th, 0.22).add(V(0, 0.135, 0)); place(g[S], at); hand(p, S, k, { at, f: V(0, -0.15, 1), palm: V(0, -1, -0.15), pole: V(k, -0.3, -0.8) }) })
    },
  },
  hanging_leg_raise: {
    hot: ['abs'], warm: ['quads'], cam: { from: [4.6, 1.5, 2.2], at: [0, 1.28, 0.1], fov: 31 },
    setup(g) { const b = bar(1.5); b.position.y = 2.3; g.add(b, post(0.75, 0, 2.33), post(-0.75, 0, 2.33)) },
    pose(p, s) {
      const h = p.b.root.head, y = 2.3 - armOf(p, 'L') - 0.18 - p.b['upperarm01.L'].head.y; trunk(p, { hip: V(0, h.y + y, h.z + 0.07 * s), lean: -14 * s, curl: 12 * s, head: 6 })
      const a = rad(lerp(2, 88, s)); both((S, k) => leg(p, S, k, { ankle: joint(p, `upperleg01.${S}`).clone().add(V(-k * 0.03, -Math.cos(a), Math.sin(a)).multiplyScalar(legOf(p, S) * 0.985)), up: 45 - a * 57.3, out: 0, knee: V(0, Math.sin(a), Math.cos(a)) }))
      both((S, k) => hand(p, S, k, { at: V(k * 0.24, 2.3, 0), f: V(0, 1, 0.05), palm: V(0, 0, 1), pole: V(k, -0.3, -0.3), r: 0.016 }))
    },
  },
  dead_bug: {
    hot: ['abs'], cam: { from: [3.9, 1.5, 1.6], at: [0, 0.3, -0.05], fov: 27 },
    pose(p, s) {
      lie(p, V(0, 0.012, -0.45)); const L = (S, k, t) => { const th = joint(p, `upperleg01.${S}`), a = limb(p, `upperleg01.${S}`, `lowerleg01.${S}`), b = limb(p, `lowerleg01.${S}`, `foot.${S}`); leg(p, S, k, { ankle: th.clone().add(V(0, lerp(a, 0.03, t), lerp(b, (a + b) * 0.98, t))), up: lerp(-60, -70, t), out: 0, knee: V(0, 1, -0.05) }) }
      L('L', 1, 0); L('R', -1, s)
      both((S, k) => { const a = k > 0 ? rad(82 * s) : 0, f = V(0, Math.cos(a), -Math.sin(a)); hand(p, S, k, { at: shoulder(p, S).clone().addScaledVector(f, armOf(p, S) * 0.985 + 0.04 * (1 - a)), f, palm: V(-k), pole: V(k, 0, 0.3), open: true }) })
    },
  },
  superman: {
    hot: ['lower_back'], warm: ['glutes'], cam: { from: [3.9, 1.5, -1.5], at: [0, 0.15, 0.1], fov: 30, key: [2.4, 3.6, -1.6] },
    pose(p, s) {
      trunk(p, { hip: V(0, 0.115, -0.1), lean: 90 - 4 * s, curl: -24 * s, head: lerp(-8, -14, s) }); const r = rad(13 * s)
      both((S, k) => leg(p, S, k, { ankle: joint(p, `upperleg01.${S}`).clone().add(V(k * 0.05, Math.sin(r) - 0.03 * (1 - s), -Math.cos(r)).multiplyScalar(legOf(p, S) * 0.99)), up: 160 + 13 * s, out: 0, knee: V(0, -1, 0) }))
      both((S, k) => { const sh = shoulder(p, S); hand(p, S, k, { at: V(sh.x + k * 0.07, Math.max(0.03, sh.y + lerp(-0.06, 0.06, s)), sh.z + armOf(p, S) * 0.97), f: V(0, 0.12 * s, 1), palm: V(0, -1, 0), pole: V(k, 0.2, 0), open: true }) })
    },
  },
  reverse_curl: {
    hot: ['forearm'], warm: ['biceps'], cam: { from: [2.3, 1.2, 4.2], at: [0, 0.93, 0], fov: 25 }, setup(g) { g.b = barbell(0.12); g.add(g.b) },
    pose(p, s, g) {
      stand(p); const sh = shoulder(p, 'L'), l1 = limb(p, 'upperarm01.L', 'lowerarm01.L'), l2 = limb(p, 'lowerarm01.L', 'wrist.L') + 0.08, a = rad(lerp(16, 125, s)), at = V(0, sh.y - l1 * 0.985 - Math.cos(a) * l2, sh.z + 0.03 + Math.sin(a) * l2); place(g.b, at)
      both((S, k) => hand(p, S, k, { at: at.clone().add(V(k * 0.23)), f: V(0, -Math.cos(a), Math.sin(a)), palm: V(0, -Math.sin(a), -Math.cos(a)), pole: V(k * 0.25, -0.3, -1), r: 0.016 }))
    },
  },
  lunge: {
    hot: ['quads', 'glutes'], cam: { from: [4.4, 1.1, 1.3], at: [0, 0.82, -0.05], fov: 25 }, setup: (g) => pair(g),
    pose(p, s, g) {
      const f = p.b['foot.L'].head; trunk(p, { hip: V(0, lerp(0.83, 0.53, s), lerp(-0.06, -0.04, s)), lean: 5 }); leg(p, 'L', 1, { ankle: V(0.1, f.y, 0.37), out: 3 })
      const up = lerp(38, 58, s); leg(p, 'R', -1, { ankle: onBall(p, 'R', V(-0.1, 0, -0.47), up), up, out: 0, flat: true }); hang(p, g)
    },
  },
  step_up: {
    hot: ['quads', 'glutes'], cam: { from: [4.6, 1.3, 1.6], at: [0, 1.02, 0], fov: 29 }, setup(g) { g.add(block(0.7, 0.36, 0.46)); g.children[0].position.z = 0.27; pair(g) },
    pose(p, s, g) {
      const h = p.b.root.head, f = p.b['foot.L'].head.y, e = Math.max(0, (s - 0.25) / 0.75); trunk(p, { hip: V(0, lerp(h.y - 0.03, h.y + 0.355, s), lerp(-0.17, 0.15, s ** 0.7)), lean: 14 * Math.sin(Math.PI * Math.min(1, s * 0.9 + 0.1)) })
      leg(p, 'L', 1, { ankle: V(0.1, 0.36 + f, 0.15), out: 4 }); leg(p, 'R', -1, { ankle: V(-0.1, f + 0.36 * Math.min(1, e * 1.25) + 0.07 * Math.sin(Math.PI * e), lerp(-0.24, 0.15, e ** 1.7)), up: 30 * Math.sin(Math.PI * Math.min(1, s * 1.1)), out: 4 }); hang(p, g)
    },
  },
  bench_dip: {
    hot: ['triceps'], warm: ['delts'], cam: { from: [4.1, 1.3, 1.3], at: [0, 0.6, 0.2], fov: 24 }, setup(g) { const b = box(1.1, 0.09, 0.34); b.position.set(0, 0.42, -0.24); g.add(b); for (const x of [0.4, -0.4]) { const l = box(0.06, 0.37, 0.28); l.position.set(x, 0.185, -0.24); g.add(l) } },
    pose(p, s) {
      const B = p.b, up = B['upperarm01.L'].head.clone().sub(B.root.head), y = lerp(0.465 + armOf(p, 'L') + 0.03, 0.465 + 0.27, s); trunk(p, { hip: V(0, y - up.y, lerp(0.09, 0.13, s)), lean: 3 })
      both((S, k) => leg(p, S, k, { ankle: V(k * 0.1, 0.085, 0.86), up: -38, out: 4, knee: V(0, 1, 0.4) })); both((S, k) => hand(p, S, k, { at: V(k * 0.22, 0.455, -0.09), f: V(0, -0.45, 1), palm: V(0, -1, -0.45), pole: V(k * 0.15, 0.2, -1), fist: 0.45, r: 0.012 }))
    },
  },
  single_leg_glute_bridge: {
    hot: ['glutes'], warm: ['hamstrings'], cam: { from: [4.4, 1.0, 1.7], at: [0, 0.32, 0.1], fov: 22 },
    pose(p, s) {
      const B = p.b, a = lerp(-88, -115, s), c = V(0, B['upperarm01.L'].head.y - 0.02, B.spine01.head.z - 0.085); trunk(p, { hip: B.root.head.clone().sub(c).applyQuaternion(Q(X, a)).add(V(0, 0.012, -0.5)), lean: a, curl: 5 * s, head: lerp(4, 20, s) })
      leg(p, 'L', 1, { ankle: V(0.1, B['foot.L'].head.y, 0.5), out: 4, knee: V(0.1, 1, 0.3) }); const t = rad(lerp(38, 30, s)); leg(p, 'R', -1, { ankle: joint(p, 'upperleg01.R').clone().add(V(0, Math.sin(t), Math.cos(t)).multiplyScalar(legOf(p, 'R') * 0.985)), up: -70, out: 0, knee: V(0, 1, -0.4) })
      both((S, k) => { const sh = shoulder(p, S); hand(p, S, k, { at: V(sh.x + k * 0.16, 0.035, sh.z + 0.5), f: V(k * 0.12, -0.02, 1), palm: V(0, -1, 0), pole: V(k, 0.1, -0.2), open: true }) })
    },
  },
  pike_push_up: {
    hot: ['delts'], warm: ['triceps'], cam: { from: [4.2, 1.2, 0.9], at: [0, 0.45, 0.45], fov: 24 },
    pose(p, s) {
      const e = rad(lerp(63, 50, s)), an = onBall(p, 'L', V(0.1, 0, 0.02), 40), lean = lerp(142, 150, s), J = p.b['upperleg01.L'].head.clone().sub(p.b.root.head).applyQuaternion(Q(X, lean)), d = legOf(p, 'L') * 0.985
      trunk(p, { hip: V(0, an.y + Math.sin(e) * d - J.y, an.z + Math.cos(e) * d - J.z), lean, head: lerp(6, 22, s) }); both((S, k) => leg(p, S, k, { ankle: onBall(p, S, V(k * 0.1, 0, 0.02), 40), up: 40, out: 0, flat: true, knee: V(0, -0.5, 1) }))
      both((S, k) => hand(p, S, k, { at: V(k * 0.25, 0.03, 0.8), f: V(-k * 0.12, 0, 1), palm: V(0, -1, 0), pole: V(k * 0.7, 0.4, -1), open: true }))
    },
  },
  face_pull: {
    hot: ['delts'], warm: ['traps'], cam: { from: [3.3, 1.7, -3.5], at: [0, 1.0, 0.35], fov: 27, key: [2.2, 3.8, -2.2] }, setup(g) { g.add(post(0, 1.45, 2.0)); g.c = [cable(), cable(), cable()]; g.add(...g.c); g.L = bar(0.13, 0.014); g.R = bar(0.13, 0.014); g.add(g.L, g.R) },
    pose(p, s, g) {
      stand(p, { lean: -4 }); const sh = shoulder(p, 'L'), tip = V(0, 1.72, 1.42), knot = V(0, lerp(sh.y + 0.13, sh.y + 0.17, s), lerp(sh.z + armOf(p, 'L') + 0.16, sh.z + 0.33, s)); pull(g.c[0], tip, knot)
      both((S, k) => { const x = shoulder(p, S), at = V(lerp(k * 0.07, k * 0.3, s), lerp(x.y + 0.05, x.y + 0.16, s), lerp(x.z + armOf(p, S) * 0.96, x.z + 0.12, s)); const h = hand(p, S, k, { at, f: V(k * 0.1 * s, lerp(0.05, 0.85, s), lerp(1, 0.35, s)), palm: V(-k, 0, 0.3 * s), pole: V(k, lerp(-0.4, -0.05, s), -0.35), r: 0.014 }); place(g[S], at, h.axis); pull(g.c[k > 0 ? 1 : 2], knot, at) })
    },
  },
  cable_crossover: {
    hot: ['chest'], cam: { from: [1.3, 1.5, 5.2], at: [0, 1.0, 0], fov: 27 }, setup(g) { g.add(post(1.15, -0.25, 2.15), post(-1.15, -0.25, 2.15)); g.L = bar(0.13, 0.014); g.R = bar(0.13, 0.014); g.cL = cable(); g.cR = cable(); g.add(g.L, g.R, g.cL, g.cR) },
    pose(p, s, g) {
      trunk(p, { lean: 12, hip: p.b.root.head.clone().add(V(0, -0.02, -0.02)) }); leg(p, 'L', 1, { ankle: p.b['foot.L'].head.clone().add(V(0, 0, 0.16)) }); leg(p, 'R', -1, { ankle: p.b['foot.R'].head.clone().add(V(0, 0, -0.12)) })
      both((S, k) => { const x = shoulder(p, S), l = armOf(p, S) * 0.93 + 0.05, d = V(lerp(k * 0.95, -k * 0.2, s), lerp(-0.05, -0.75, s), lerp(0.12, 0.62, s) + 0.35 * Math.sin(Math.PI * s)).normalize(), at = x.clone().addScaledVector(d, l), palm = V(lerp(0, -k, s), lerp(-0.6, -0.1, s), lerp(1, 0.2, s)); const h = hand(p, S, k, { at, f: d, palm, pole: V(k, 0.3, -0.6), r: 0.014 }); place(g[S], at, h.axis); pull(g[`c${S}`], V(k * 1.12, 2.05, -0.25), at) })
    },
  },
  machine_chest_press: {
    hot: ['chest'], warm: ['triceps', 'delts'], cam: { from: [3.4, 1.4, 3.0], at: [0, 0.8, 0.1], fov: 26 },
    setup(g) { bench(g); g.frame = [post(0.46, -0.42, 1.5), post(-0.46, -0.42, 1.5)]; g.add(...g.frame); for (const S of ['L', 'R']) { g[S] = bar(0.2, 0.017); g['a' + S] = bar(1, 0.022); g.add(g[S], g['a' + S]) } const t = bar(0.98, 0.022); t.position.set(0, 1.46, -0.42); g.add(t) },
    pose(p, s, g) {
      sit(p, g, -6)
      both((S, k) => { const sh = shoulder(p, S), at = V(lerp(sh.x + k * 0.14, sh.x + k * 0.02, s), sh.y - 0.09, lerp(sh.z + 0.15, sh.z + armOf(p, S) * 0.96 + 0.05, s)); hand(p, S, k, { at, f: V(0, 0.12, 1), palm: V(0, -1, 0.12), pole: V(k, -0.35, -0.3), r: 0.018 }); place(g[S], at.clone().add(V(k * 0.04)))
        const a = at.clone().add(V(k * 0.14)), b = V(k * 0.46, 1.42, -0.42), r = g['a' + S]; place(r, mix(a, b, 0.5), b.clone().sub(a)); r.scale.set(a.distanceTo(b), 1, 1) })
    },
  },
  pallof_press: {
    hot: ['obliques'], warm: ['abs'], cam: { from: [2.6, 1.3, 4.2], at: [0.25, 0.95, 0.1], fov: 27 }, setup(g) { g.add(post(1.35, 0.2, 1.7)); g.c = cable(); g.h = bar(0.12, 0.016); g.add(g.c, g.h) },
    pose(p, s, g) {
      const h = p.b.root.head; trunk(p, { hip: V(0, h.y - 0.035, h.z - 0.02), lean: 3 }); both((S, k) => leg(p, S, k, { ankle: p.b[`foot.${S}`].head.clone().add(V(k * 0.05)), out: 12, knee: V(k * 0.2, 0, 1) }))
      const sh = shoulder(p, 'L'), at = V(0, sh.y - 0.14, lerp(sh.z + 0.24, sh.z + armOf(p, 'L') * 0.93, s)); place(g.h, at, Y); pull(g.c, V(1.32, at.y, 0.2), at.clone().add(V(0.02)))
      both((S, k) => hand(p, S, k, { at: at.clone().add(V(k * 0.012, k * 0.012, k > 0 ? 0 : 0.022)), f: V(-k * lerp(0.75, 0.3, s), 0, 1), palm: V(-k, 0, 0), pole: V(k, -0.9, -0.2), r: 0.014, fist: 0.85 }))
    },
  },
  cable_woodchop: {
    hot: ['obliques'], warm: ['abs'], cam: { from: [1.0, 1.35, 4.9], at: [0.2, 1.0, 0], fov: 28 }, setup(g) { g.add(post(1.25, 0.15, 2.15)); g.c = cable(); g.h = bar(0.12, 0.016); g.add(g.c, g.h) },
    pose(p, s, g) {
      const h = p.b.root.head, yaw = lerp(38, -38, s); trunk(p, { hip: V(lerp(0.05, -0.05, s), h.y - lerp(0.05, 0.12, s), h.z - 0.03), lean: lerp(2, 14, s) })
      const ax = V(0, 1, 0).applyQuaternion(p.b.spine01.q); for (const n of ['spine04', 'spine03', 'spine02', 'spine01']) p.turn(n, Q(ax, yaw / 4)); p.solve()
      both((S, k) => leg(p, S, k, { ankle: p.b[`foot.${S}`].head.clone().add(V(k * 0.1)), out: 14, knee: V(k * 0.25, 0, 1) }))
      const m = mix(shoulder(p, 'L'), shoulder(p, 'R'), 0.5), a = rad(lerp(48, -42, s)), e = rad(lerp(32, -48, s)), d = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), at = m.clone().addScaledVector(d, armOf(p, 'L') * 0.93), side = V(0, 1, 0).cross(d).normalize()
      place(g.h, at, d.clone().cross(side)); pull(g.c, V(1.22, 2.05, 0.15), at)
      both((S, k) => hand(p, S, k, { at: at.clone().addScaledVector(side, k * 0.014).addScaledVector(d, k > 0 ? 0 : 0.02), f: d.clone().addScaledVector(side, -k * 0.25), palm: side.clone().multiplyScalar(-k), pole: side.clone().multiplyScalar(k).add(V(0, -0.8, 0)), r: 0.014, fist: 0.85 }))
    },
  },
  mountain_climber: {
    hot: ['abs'], warm: ['quads'], cam: { from: [4.1, 1.1, 1.2], at: [0, 0.38, 0], fov: 25 }, seconds: 4,
    pose(p, s) {
      trunk(p, { hip: V(0, 0.65, -0.1), lean: 80, curl: 6, head: -20 }); const ball = V(0, 0, -0.86)
      const go = (S, k, t) => { const u = lerp(48, 62, t), a = onBall(p, S, ball.clone().setX(k * 0.09), u), b = joint(p, `upperleg01.${S}`).clone().add(V(k * 0.02, -0.34, 0.1)); leg(p, S, k, { ankle: a.lerp(b, t).add(V(0, 0.1 * Math.sin(Math.PI * t), 0)), up: u, out: 0, flat: t < 0.02, knee: V(0, 0, 1) }) }
      go('L', 1, Math.max(0, 1 - 2 * s)); go('R', -1, Math.max(0, 2 * s - 1))
      both((S, k) => { const sh = shoulder(p, S); hand(p, S, k, { at: V(k * 0.21, 0.03, sh.z - 0.0), f: V(-k * 0.05, 0, 1), palm: V(0, -1, 0), pole: V(k * 0.4, 0, -1), open: true }) })
    },
  },
  jump_squat: {
    hot: ['quads', 'glutes'], warm: ['calves'], cam: { from: [4.4, 1.15, 2.4], at: [0, 0.98, 0], fov: 28 }, seconds: 2,
    pose(p, s) {
      const h = p.b.root.head, f = p.b['foot.L'].head, c = 1 - Math.min(1, s / 0.55), j = Math.max(0, (s - 0.55) / 0.45), y = 0.3 * Math.sin(j * Math.PI / 2), up = 48 * Math.min(1, j * 1.6)
      const ank = (S, k) => onBall(p, S, V(k * 0.14, y, 0.13), up), dy = ank('L', 1).y - f.y; trunk(p, { hip: V(0, lerp(h.y - 0.006, 0.5, c) + dy, lerp(h.z, h.z - 0.2, c)), lean: 34 * c, head: -20 * c })
      both((S, k) => leg(p, S, k, { ankle: ank(S, k), up, out: 0, knee: V(k * 0.28, 0, 1) }))
      both((S, k) => { const a = rad(lerp(-28, 62, c)), sh = shoulder(p, S), d = V(k * 0.12, -Math.cos(a), Math.sin(a)).normalize(); hand(p, S, k, { at: sh.clone().addScaledVector(d, armOf(p, S) * 0.9 + 0.05), f: d, palm: V(-k), pole: V(k * 0.3, -0.2, -1), fist: 0.6 }) })
    },
  },
}
