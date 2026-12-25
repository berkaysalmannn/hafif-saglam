// One entry per exercise: which muscles glow, the camera, the equipment and the pose for s = 0 (start) to 1 (end).
import { V, Q, X, Y, Z, mix, rad, lerp, both, trunk, leg, onBall, hand, dumbbell, barbell, bar, block, box, post, place } from './kit.js'
const joint = (p, n) => p.b[n].p
const limb = (p, a, b) => p.b[a].head.distanceTo(p.b[b].head)

import { MORE } from './more.js'
import { VARIANTS } from './variants.js'
export const MOVES = {
  ...MORE,
  ...VARIANTS,
  hammer_curl: {
    hot: ['biceps', 'forearm'], cam: { from: [1.9, 1.15, 4.4], at: [0, 0.93, 0], fov: 24 },
    setup(g) { g.L = dumbbell(); g.R = dumbbell(); g.add(g.L, g.R) },
    pose(p, s, g) {
      trunk(p); both((S, k) => leg(p, S, k))
      both((S, k) => {
        const sh = joint(p, `upperarm01.${S}`), l1 = limb(p, `upperarm01.${S}`, `lowerarm01.${S}`), l2 = limb(p, `lowerarm01.${S}`, `wrist.${S}`)
        const elbow = sh.clone().add(V(k * 0.05, -1, 0.02 + 0.05 * s).normalize().multiplyScalar(l1)), a = rad(lerp(7, 132, s)), f = V(k * 0.04, -Math.cos(a), Math.sin(a)), at = elbow.clone().addScaledVector(f, l2 + 0.08)
        const h = hand(p, S, k, { at, f, palm: V(-k), pole: V(k * 0.12, 0, -1) }); place(g[S], at, h.axis)
      })
    },
  },
  goblet_squat: {
    hot: ['quads', 'glutes'], cam: { from: [4.1, 1.05, 2.3], at: [0, 0.86, 0], fov: 24 },
    setup(g) { g.d = dumbbell(0.075); g.add(g.d) },
    pose(p, s, g) {
      const h0 = p.b.root.head, lean = 30 * s, hip = V(0, lerp(h0.y - 0.004, 0.4, s), h0.z - 0.19 * s)
      trunk(p, { hip, lean, curl: 2 * s })
      both((S, k) => leg(p, S, k, { ankle: p.b[`foot.${S}`].head.clone().add(V(k * 0.03)), out: 22, knee: V(k * 0.42, 0, 1) }))
      const r = p.b.spine01.q, chest = joint(p, 'spine01').clone().add(V(0, -0.02, 0.25).applyQuaternion(r)), up = Y.clone().applyQuaternion(r)
      place(g.d, chest, up)
      both((S, k) => hand(p, S, k, { at: chest.clone().addScaledVector(up, 0.045).add(V(k * 0.052, 0, 0)), f: V(-k * 0.25, 0.8, 0.55).applyQuaternion(r), palm: V(-k, 0, 0.1).applyQuaternion(r), pole: V(k * 0.35, -1, 0.1), fist: 0.35, r: 0.012 }))
    },
  },
  standing_calf_raise: {
    hot: ['calves'], cam: { from: [4.4, 1.0, 1.5], at: [0, 1.04, 0], fov: 25 },
    setup(g) { g.add(block(0.75, 0.16, 0.34), post(0.24, 0.5, 1.5)); g.children[0].position.z = 0.17 },
    pose(p, s) {
      const up = lerp(-20, 42, s), h0 = p.b.root.head, a0 = p.b['foot.L'].head
      const ankle = (S, k) => onBall(p, S, V(k * 0.1, 0.16, 0.045), up)
      const a = ankle('L', 1); trunk(p, { hip: V(0, h0.y + a.y - a0.y - 0.006, h0.z + a.z - a0.z + 0.02), lean: 1 })
      both((S, k) => leg(p, S, k, { ankle: ankle(S, k), up, out: 0, flat: true }))
      const at = V(0.24, 1.22, 0.5); hand(p, 'L', 1, { at, f: V(0, 0.2, 1), palm: V(-1), pole: V(0.6, -1, -0.3), r: 0.035, fist: 0.75 })
      const sh = joint(p, 'upperarm01.R'); hand(p, 'R', -1, { at: sh.clone().add(V(-0.08, -0.6, 0.03)), f: V(0, -1, 0.05), palm: V(1), pole: V(-0.2, 0, -1), fist: 0.35, r: 0.03 })
    },
  },
  pull_up: {
    hot: ['lats'], warm: ['biceps', 'traps', 'forearm'], cam: { from: [-1.5, 1.35, -5.6], at: [0, 1.32, 0], fov: 27, key: [-2, 3.8, -3] },
    setup(g) { const b = bar(1.7); b.position.y = 2.3; g.add(b, post(0.85, 0, 2.33), post(-0.85, 0, 2.33)) },
    pose(p, s) {
      const h0 = p.b.root.head, sh = p.b['upperarm01.L'].head, reachUp = limb(p, 'upperarm01.L', 'lowerarm01.L') + limb(p, 'lowerarm01.L', 'wrist.L')
      const low = 2.3 - (reachUp + 0.075) - sh.y, y = lerp(low - 0.105, 2.3 - 0.13 - sh.y, s)
      trunk(p, { hip: V(0, h0.y + y, h0.z - lerp(0.02, 0.17, s)), lean: lerp(0, -14, s), curl: -6 * s, head: lerp(-4, 6, s) })
      both((S, k) => { const a = p.b.root, th = joint(p, `upperleg01.${S}`), l = limb(p, `upperleg01.${S}`, `lowerleg01.${S}`), m = limb(p, `lowerleg01.${S}`, `foot.${S}`); leg(p, S, k, { ankle: th.clone().add(V(0, -Math.cos(rad(4)) * l, Math.sin(rad(4)) * l)).add(V(-k * 0.02, -Math.cos(rad(38)) * m, -Math.sin(rad(38)) * m)), up: 62, out: 0 }) })
      both((S, k) => hand(p, S, k, { at: V(k * 0.33, 2.3, 0), f: V(k * 0.05, 1, 0.1), palm: V(0, 0, 1), pole: V(k * 1, -0.75, lerp(0.1, -0.25, s)), r: 0.016 }))
    },
  },
  hip_thrust: {
    hot: ['glutes'], warm: ['hamstrings'], cam: { from: [3.6, 1.25, 3.1], at: [0, 0.46, 0.3], fov: 21, key: [2.6, 3.6, 1.4] },
    setup(g) { const b = box(1.1, 0.1, 0.36); b.position.set(0, 0.37, -0.17); g.add(b); for (const x of [0.42, -0.42]) { const l = box(0.06, 0.32, 0.3); l.position.set(x, 0.16, -0.17); g.add(l) } g.b = barbell(0.17); g.add(g.b) },
    pose(p, s, g) {
      const B = p.b, R = Q(X, lerp(-50, -88, s)), c0 = V(0, B['upperarm01.L'].head.y - 0.13, B.spine01.head.z - 0.09), edge = V(0, 0.43, -0.02)
      const hip = B.root.head.clone().sub(c0).applyQuaternion(R).add(edge)
      trunk(p, { hip, lean: lerp(-50, -88, s), curl: 4, head: lerp(14, 40, s) })
      both((S, k) => leg(p, S, k, { ankle: V(k * 0.17, B[`foot.${S}`].head.y, 0.86), out: 14, knee: V(k * 0.3, 1, 0.5) }))
      const at = B.root.p.clone().add(V(0, -0.02, 0.165).applyQuaternion(R)); place(g.b, at)
      both((S, k) => hand(p, S, k, { at: at.clone().add(V(k * 0.36)), f: V(0, -0.35, 1), palm: V(0, -1, -0.3), pole: V(k * 1, 0.1, -0.7), r: 0.016 }))
    },
  },
  back_squat: {
    hot: ['quads', 'glutes'], warm: ['lower_back'], cam: { from: [4.1, 1.1, 2.6], at: [0, 0.88, -0.05], fov: 25 },
    setup(g) { g.b = barbell(0.21); g.add(g.b) },
    pose(p, s, g) {
      const h0 = p.b.root.head
      trunk(p, { hip: V(0, lerp(h0.y - 0.004, 0.42, s), h0.z - lerp(0.02, 0.24, s)), lean: lerp(4, 36, s), head: lerp(-3, -24, s) })
      both((S, k) => leg(p, S, k, { ankle: p.b[`foot.${S}`].head.clone().add(V(k * 0.03)), out: 20, knee: V(k * 0.4, 0, 1) }))
      const r = p.b.spine01.q, at = joint(p, 'neck01').clone().add(V(0, -0.035, -0.085).applyQuaternion(r)); place(g.b, at)
      both((S, k) => hand(p, S, k, { at: at.clone().add(V(k * 0.4)), f: V(k * 0.1, 1, -0.35).applyQuaternion(r), palm: V(0, 0.1, 1).applyQuaternion(r), pole: V(k * 0.25, -1, -0.5).applyQuaternion(r), r: 0.016 }))
    },
  },
  romanian_deadlift: {
    hot: ['hamstrings', 'glutes'], warm: ['lower_back'], cam: { from: [4.3, 1.1, -2.1], at: [0, 0.86, 0], fov: 25, key: [2.4, 3.6, -1.6] },
    setup(g) { g.b = barbell(0.2); g.add(g.b) }, pose: (p, s, g) => hinge(p, g, { lean: lerp(2, 76, s), back: lerp(0.01, 0.27, s), drop: lerp(0.006, 0.085, s) }),
  },
  deadlift: {
    hot: ['glutes', 'lower_back'], warm: ['hamstrings', 'quads', 'traps', 'forearm'], cam: { from: [4.3, 1.1, -2.1], at: [0, 0.86, 0], fov: 25, key: [2.4, 3.6, -1.6] },
    setup(g) { g.b = barbell(0.225); g.add(g.b) },
    pose(p, s, g) { const d = 1 - s; hinge(p, g, { lean: lerp(1, 58, d), back: lerp(0.01, 0.3, d), drop: lerp(0.006, 0.36, d), floor: 0.225 }) },
  },
  overhead_press: {
    hot: ['delts'], warm: ['triceps'], cam: { from: [2.1, 1.25, 5], at: [0, 1.1, 0], fov: 27 },
    setup(g) { g.b = barbell(0.17); g.add(g.b) },
    pose(p, s, g) {
      const mid = Math.sin(Math.PI * Math.min(1, s * 1.3)); trunk(p, { lean: -5 * mid, head: -6 * mid }); both((S, k) => leg(p, S, k))
      const sh = joint(p, 'upperarm01.L'), l = limb(p, 'upperarm01.L', 'lowerarm01.L') + limb(p, 'lowerarm01.L', 'wrist.L')
      const at = V(0, lerp(sh.y - 0.01, sh.y + l + 0.19, s), lerp(sh.z + 0.17, sh.z + 0.0, s) + 0.05 * Math.sin(Math.PI * s)); place(g.b, at)
      both((S, k) => hand(p, S, k, { at: at.clone().add(V(k * 0.27)), f: V(0, 1, -0.15), palm: V(0, 0.1, 1), pole: V(k * lerp(0.25, 1, s), -1, lerp(0.35, 0.1, s)), r: 0.016 }))
    },
  },
  glute_bridge: {
    hot: ['glutes'], warm: ['hamstrings'], cam: { from: [4.4, 1.0, 1.7], at: [0, 0.22, 0.1], fov: 21 },
    pose(p, s) {
      const B = p.b, a = lerp(-88, -117, s), R = Q(X, a), c0 = V(0, B['upperarm01.L'].head.y - 0.02, B.spine01.head.z - 0.085)
      trunk(p, { hip: B.root.head.clone().sub(c0).applyQuaternion(R).add(V(0, 0.012, -0.5)), lean: a, curl: lerp(0, 6, s), head: lerp(4, 20, s) })
      both((S, k) => leg(p, S, k, { ankle: V(k * 0.14, B[`foot.${S}`].head.y, 0.5), out: 8, knee: V(k * 0.12, 1, 0.3) }))
      both((S, k) => { const sh = joint(p, `upperarm01.${S}`); hand(p, S, k, { at: V(sh.x + k * 0.16, 0.035, sh.z + 0.5), f: V(k * 0.12, -0.02, 1), palm: V(0, -1, 0), pole: V(k, 0.1, -0.2), open: true }) })
    },
  },
  bulgarian_split_squat: {
    hot: ['quads', 'glutes'], cam: { from: [4.5, 1.05, 1.2], at: [0, 0.84, -0.15], fov: 25 },
    setup(g) { const b = box(0.8, 0.09, 0.32); b.position.set(-0.1, 0.4, -0.86); g.add(b); for (const x of [0.2, -0.4]) { const l = box(0.06, 0.36, 0.26); l.position.set(x, 0.18, -0.86); g.add(l) } g.L = dumbbell(); g.R = dumbbell(); g.add(g.L, g.R) },
    pose(p, s, g) {
      const h0 = p.b.root.head, f = p.b['foot.L'].head
      trunk(p, { hip: V(0, lerp(h0.y - 0.045, 0.52, s), lerp(-0.02, -0.14, s)), lean: lerp(5, 20, s) })
      leg(p, 'L', 1, { ankle: V(0.1, f.y, 0.16), out: 4 }); leg(p, 'R', -1, { ankle: V(-0.12, 0.52, -0.82), out: 0, up: 145, knee: V(-0.1, -0.6, 1) })
      hang(p, g)
    },
  },
  front_raise: {
    hot: ['delts'], cam: { from: [3.4, 1.2, 3.6], at: [0, 0.93, 0.1], fov: 24 },
    setup(g) { g.L = dumbbell(); g.R = dumbbell(); g.add(g.L, g.R) },
    pose(p, s, g) {
      trunk(p, { lean: 1 }); both((S, k) => leg(p, S, k)); const a = rad(lerp(9, 92, s))
      both((S, k) => { const sh = joint(p, `upperarm01.${S}`), l = limb(p, `upperarm01.${S}`, `lowerarm01.${S}`) + limb(p, `lowerarm01.${S}`, `wrist.${S}`), f = V(k * 0.03, -Math.cos(a), Math.sin(a)), at = sh.clone().addScaledVector(f, l + 0.045); const h = hand(p, S, k, { at, f, palm: V(0, -Math.sin(a), -Math.cos(a)), pole: V(k * 1, Math.sin(a) * 0.3, -0.4) }); place(g[S], at, h.axis) })
    },
  },
  dumbbell_bench_press: {
    hot: ['chest'], warm: ['triceps', 'delts'], cam: { from: [3.7, 1.7, 2.7], at: [0, 0.62, -0.05], fov: 23 },
    setup(g) { const b = box(0.3, 0.09, 1.25); b.position.set(0, 0.4, -0.32); g.add(b); for (const z of [0.1, -0.75]) { const l = box(0.24, 0.36, 0.06); l.position.set(0, 0.18, z); g.add(l) } g.L = dumbbell(0.06); g.R = dumbbell(0.06); g.add(g.L, g.R) },
    pose(p, s, g) {
      const B = p.b, R = Q(X, -90), c0 = V(0, B['upperarm01.L'].head.y, B.spine01.head.z - 0.1)
      trunk(p, { hip: B.root.head.clone().sub(c0).applyQuaternion(R).add(V(0, 0.445, -0.42)), lean: -90, head: 6 })
      both((S, k) => leg(p, S, k, { ankle: V(k * 0.26, B[`foot.${S}`].head.y, 0.52), out: 18, knee: V(k * 0.3, 1, 0.6) }))
      both((S, k) => {
        const sh = joint(p, `upperarm01.${S}`), l = limb(p, `upperarm01.${S}`, `lowerarm01.${S}`) + limb(p, `lowerarm01.${S}`, `wrist.${S}`), at = V(lerp(sh.x + k * 0.2, sh.x - k * 0.06, s), lerp(sh.y + 0.12, sh.y + l + 0.055, s), lerp(sh.z + 0.16, sh.z + 0.05, s))
        const h = hand(p, S, k, { at, f: V(0, 1, 0), palm: V(0, 0, 1), pole: V(k * 1, -0.6, 0.45) }); place(g[S], at, X)
      })
    },
  },
  chest_dip: {
    hot: ['chest', 'triceps'], warm: ['delts'], cam: { from: [3.2, 1.55, 4.4], at: [0, 1.22, 0], fov: 25 },
    setup(g) { for (const k of [1, -1]) { const b = bar(1); b.rotation.y = Math.PI / 2; b.position.set(k * 0.31, 1.12, 0); g.add(b); g.add(post(k * 0.31, -0.47, 1.12)) } },
    pose(p, s) {
      const B = p.b, arm = limb(p, 'upperarm01.L', 'lowerarm01.L') + limb(p, 'lowerarm01.L', 'wrist.L'), sh = B['upperarm01.L'].head, d = 1 - (1 - s), top = 1.12 + arm + 0.045 - sh.y, lean = lerp(8, 32, d)
      const y = lerp(top, 1.12 + 0.2 - sh.y, d), up = sh.clone().sub(B.root.head)
      const hip = V(0, sh.y + y, lerp(0.03, 0.15, d)).sub(V(0, up.y, up.z).applyQuaternion(Q(X, lean)))
      trunk(p, { hip, lean, head: -lean * 0.5 })
      both((S, k) => { const th = joint(p, `upperleg01.${S}`), l = limb(p, `upperleg01.${S}`, `lowerleg01.${S}`), m = limb(p, `lowerleg01.${S}`, `foot.${S}`); leg(p, S, k, { ankle: th.clone().add(V(-k * 0.03, -Math.cos(rad(6)) * l - Math.cos(rad(80)) * m, -Math.sin(rad(6)) * l * 0 - Math.sin(rad(80)) * m)), up: 110, out: 0 }) })
      both((S, k) => hand(p, S, k, { at: V(k * 0.31, 1.12, 0), f: V(k * 0.75, -0.6, 0.0), palm: V(0, -1, 0), pole: V(k * 0.35, 0.1, -1), r: 0.016 }))
    },
  },
}
/** Hip hinge with a barbell close to the legs. With `floor`, the bar never goes lower than that. */
function hinge(p, g, { lean, back, drop, floor = 0 }) {
  const h0 = p.b.root.head; trunk(p, { hip: V(0, h0.y - drop, h0.z - back), lean, head: -lean * 0.45 })
  both((S, k) => leg(p, S, k, { out: 6 }))
  const sh = joint(p, 'upperarm01.L'), l = limb(p, 'upperarm01.L', 'lowerarm01.L') + limb(p, 'lowerarm01.L', 'wrist.L'), kn = joint(p, 'lowerleg01.L')
  const z = Math.max(kn.z + 0.075, p.b['foot.L'].head.z + 0.1), reach = l + 0.055, dz = z - sh.z
  const at = V(0, Math.max(floor, sh.y - Math.sqrt(Math.max(0.01, reach * reach - dz * dz))), z); place(g.b, at)
  both((S, k) => hand(p, S, k, { at: at.clone().add(V(k * 0.27)), f: V(0, -1, 0).lerp(V(0, 0, 1), 0.05), palm: V(0, 0, -1), pole: V(k * 0.6, 0, -1), r: 0.016 }))
}
/** Both arms hang down with a dumbbell in each hand. */
export function hang(p, g) {
  both((S, k) => { const sh = joint(p, `upperarm01.${S}`), l = limb(p, `upperarm01.${S}`, `lowerarm01.${S}`) + limb(p, `lowerarm01.${S}`, `wrist.${S}`), at = sh.clone().add(V(k * 0.07, -(l + 0.05), 0.02)); const h = hand(p, S, k, { at, f: V(0, -1, 0), palm: V(-k), pole: V(k * 0.12, 0, -1) }); place(g[S], at, h.axis) })
}
