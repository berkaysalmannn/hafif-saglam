// Families of exercises that share one pattern (press, squat, hinge, row, curl ...). The glow follows the scores in exercises.json.
import * as THREE from 'three'
import data from '../../src/data/exercises.json'
import { V, Q, X, Y, mix, rad, lerp, both, trunk, leg, onBall, hand, dumbbell, barbell, bar, block, box, post, place } from './kit.js'
import { hang } from './moves.js'
import { steel, rubber } from './scene.js'
import { joint, limb, armOf, legOf, shoulder, pair, stand, bench, sit, lie, cable, pull } from './more.js'

const ZONE = { chest_upper: 'chest', chest_mid: 'chest', chest_lower: 'chest', front_delts: 'delts', side_delts: 'delts', rear_delts: 'delts', lats: 'lats', teres_major: 'lats', upper_traps: 'traps', mid_traps: 'traps', lower_traps: 'traps', rhomboids: 'traps', biceps: 'biceps', brachialis: 'biceps', brachioradialis: 'forearm', forearm_flexors: 'forearm', forearm_extensors: 'forearm', triceps: 'triceps', abs: 'abs', deep_core: 'abs', obliques: 'obliques', lower_back: 'lower_back', glute_max: 'glutes', glute_med: 'glutes', quads: 'quads', hamstrings: 'hamstrings', gastrocnemius: 'calves', soleus: 'calves' }
function glow(id) {
  const best = {}, m = data.find((e) => e.id === id).m
  for (const [k, v] of Object.entries(m)) if (ZONE[k]) best[ZONE[k]] = Math.max(best[ZONE[k]] ?? 0, v)
  const top = Math.max(...Object.values(best)), hot = Object.keys(best).filter((z) => best[z] >= top - 1)
  return { hot, warm: Object.keys(best).filter((z) => best[z] >= 6 && !hot.includes(z)) }
}
const cam = (from, at, fov, key) => ({ from, at, fov, ...(key && { key }) })
const foot = (p, S) => p.b[`foot.${S}`].head
const FWD = V(0, 0, 1)
/** Both hands on one bar. */
const grab = (p, at, grip, o) => both((S, k) => hand(p, S, k, { at: at.clone().add(V(k * grip)), r: 0.016, ...o, f: o.f.clone(), palm: o.palm.clone(), pole: typeof o.pole === 'function' ? o.pole(k) : o.pole }))
const ez = () => { const g = barbell(0.12, 1.1); g.children.forEach((c) => { if (Math.abs(c.position.x) > 0.4) c.position.x -= Math.sign(c.position.x) * 0.34 }); return g }
const kettlebell = () => { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.SphereGeometry(0.095, 40, 28), rubber), h = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.014, 16, 40), steel); b.position.y = -0.135; h.position.y = -0.045; g.add(b, h); return g }

// ---- Lying and incline presses, flies, skull crushers
function flat(g, floor) { if (floor) return; const b = box(0.3, 0.09, 1.25); b.position.set(0, 0.4, -0.32); g.add(b); for (const z of [0.1, -0.75]) { const l = box(0.24, 0.36, 0.06); l.position.set(0, 0.18, z); g.add(l) } }
function down(p, floor) { lie(p, V(0, floor ? 0.012 : 0.445, -0.42), floor ? -88 : -90); both((S, k) => leg(p, S, k, { ankle: V(k * (floor ? 0.15 : 0.26), foot(p, S).y, floor ? 0.5 : 0.52), out: floor ? 8 : 18, knee: V(k * (floor ? 0.1 : 0.3), 1, floor ? 0.3 : 0.6) })) }
function declined(g) { const b = box(0.3, 0.09, 1.2); b.quaternion.copy(Q(X, -14)); b.position.set(0, 0.47, -0.3); g.add(b); const l = box(0.24, 0.5, 0.06), m = box(0.24, 0.2, 0.06), r = bar(0.44, 0.045); l.position.set(0, 0.26, 0.14); m.position.set(0, 0.12, -0.72); r.position.set(0, 0.36, 0.52); r.children.forEach((c) => (c.material = rubber)); g.add(l, m, r) }
const press = ({ on = 'flat', tool = 'bar', grip = 0.38, neutral, one }) => ({
  cam: on === 'incline' ? cam([3.3, 1.5, 3.4], [0, 0.78, -0.05], 25) : on === 'floor' ? cam([3.7, 1.6, 2.4], [0, 0.32, -0.05], 24) : cam([3.7, 1.7, 2.7], [0, 0.62, -0.05], 24),
  setup(g) { if (on === 'incline') bench(g); else if (on === 'decline') declined(g); else flat(g, on === 'floor'); if (tool === 'bar') { g.b = barbell(0.18); g.add(g.b) } else pair(g, 0.06) },
  pose(p, s, g) {
    if (on === 'incline') sit(p, g, -52)
    else if (on === 'decline') { lie(p, V(0, 0.385, -0.42), -104); both((S, k) => leg(p, S, k, { ankle: V(k * 0.13, 0.32, 0.44), out: 0, up: -10, knee: V(k * 0.1, 1, 0.5) })) }
    else down(p, on === 'floor')
    const low = on === 'floor' ? 0.2 : on === 'incline' ? 0.06 : 0.12, z0 = on === 'decline' ? 0.24 : on === 'incline' ? 0.16 : 0.17
    if (tool === 'bar') { const sh = shoulder(p, 'L'), top = Math.sqrt(armOf(p, 'L') ** 2 - (grip - 0.19) ** 2) + 0.05, at = V(0, lerp(sh.y + low, sh.y + top, s), lerp(sh.z + z0, sh.z + 0.05, s)); place(g.b, at); return grab(p, at, grip, { f: Y, palm: FWD, pole: (k) => V(k * (grip < 0.25 ? 0.35 : 1), -0.6, 0.5) }) }
    both((S, k) => { const t = one && k < 0 ? 0 : s, sh = shoulder(p, S), at = V(lerp(sh.x + k * (neutral ? 0.07 : 0.2), sh.x - k * 0.05, t), lerp(sh.y + low, sh.y + armOf(p, S) + 0.055, t), lerp(sh.z + z0, sh.z + 0.05, t)); const h = hand(p, S, k, { at, f: Y, palm: neutral ? V(-k) : FWD, pole: V(k * (neutral ? 0.35 : 1), -0.6, neutral ? 0.9 : 0.45) }); place(g[S], at, h.axis) })
  },
})
const skull = (tool, grip = 0.13) => ({
  cam: cam([3.9, 1.6, 1.3], [0, 0.68, -0.25], 24), setup(g) { flat(g); if (tool === 'db') pair(g); else { g.b = tool === 'ez' ? ez() : barbell(0.13, 1.7); g.add(g.b) } },
  pose(p, s, g) {
    down(p); const a = rad(lerp(112, 6, s)), l2 = limb(p, 'lowerarm01.L', 'wrist.L') + 0.075, u = V(0, Math.cos(rad(12)), -Math.sin(rad(12)))
    both((S, k) => { const sh = shoulder(p, S), el = sh.clone().addScaledVector(u, limb(p, `upperarm01.${S}`, `lowerarm01.${S}`)), f = V(0, Math.cos(a + 0.2), -Math.sin(a + 0.2)), at = el.addScaledVector(f, l2); at.x = tool === 'db' ? sh.x : k * grip; const h = hand(p, S, k, { at, f, palm: tool === 'db' ? V(-k) : V(0, Math.sin(a + 0.2), Math.cos(a + 0.2)), pole: V(k * 0.15, 1, 0.6), r: 0.016 }); if (tool === 'db') place(g[S], at, h.axis); else place(g.b, V(0, at.y, at.z)) })
  },
})
// ---- Squats
const squat = ({ hold, depth = 0.42, lean = 36, back = 0.24, stance = 0.03, out = 20, seat }) => ({
  cam: cam([4.1, 1.15, 2.6], [0, hold === 'over' ? 1.08 : 0.88, -0.05], hold === 'over' ? 31 : 25),
  setup(g) { if (hold !== 'air') { g.b = barbell(0.21); g.add(g.b) } if (seat) { const b = block(0.5, seat, 0.4); b.position.z = -0.42; g.add(b) } },
  pose(p, s, g) {
    const h = p.b.root.head; trunk(p, { hip: V(0, lerp(h.y - 0.004, depth, s), h.z - lerp(0.02, back, s)), lean: lerp(3, lean, s), head: lerp(-3, -lean * 0.65, s) })
    both((S, k) => leg(p, S, k, { ankle: foot(p, S).clone().add(V(k * stance)), out, knee: V(k * 0.42, 0, 1) }))
    const r = p.b.spine01.q, R = (x, y, z) => V(x, y, z).applyQuaternion(r), nk = joint(p, 'neck01').clone()
    if (hold === 'air') return both((S, k) => { const sh = shoulder(p, S), a = rad(lerp(8, 86, s)), d = V(-k * 0.08, -Math.cos(a), Math.sin(a)); hand(p, S, k, { at: sh.clone().addScaledVector(d, armOf(p, S) * 0.97), f: d, palm: V(-k), pole: V(k, 0, -0.3), open: true }) })
    if (hold === 'over') { const sh = shoulder(p, 'L'), z = 0.07, l = armOf(p, 'L') + 0.12, at = V(0, sh.y + Math.sqrt(l * l - (0.52 - sh.x) ** 2 - (z - sh.z) ** 2), z); place(g.b, at); return grab(p, at, 0.52, { f: Y, palm: FWD, pole: (k) => V(k, -0.6, -0.3) }) }
    if (hold === 'front') { const at = nk.add(R(0, -0.055, 0.125)); place(g.b, at); return grab(p, at, 0.235, { f: R(0, 0.55, -1), palm: R(0, 1, 0.55), pole: () => R(0, -0.1, 1), fist: 0.6 }) }
    const at = nk.add(hold === 'low' ? R(0, -0.095, -0.11) : R(0, -0.035, -0.085)); place(g.b, at)
    grab(p, at, 0.42, { f: R(0, 1, -0.35), palm: R(0, 0.1, 1), pole: (k) => R(k * 0.25, -1, -0.5) })
  },
})
// ---- Hinges
const hinge = ({ tool = 'bar', lean = 76, back = 0.27, drop = 0.085, stance = 0, out = 6, grip = 0.27, floor = 0, up, one }) => ({
  cam: tool === 'kb' ? cam([4.0, 1.1, 2.6], [0, 0.86, 0], 25) : cam([4.3, 1.1, -2.1], [0, 0.86, 0], 25, [2.4, 3.6, -1.6]), setup(g) { if (tool === 'bar') { g.b = barbell(floor || 0.2); g.add(g.b) } else if (tool === 'kb') { g.b = kettlebell(); g.add(g.b) } else pair(g, 0.06) },
  pose(p, s, g) {
    const t = up ? 1 - s : s, h = p.b.root.head; trunk(p, { hip: V(one ? 0.06 : 0, h.y - lerp(0.006, drop, t), h.z - lerp(0.01, back, t)), lean: lerp(1, lean, t), head: -lean * 0.42 * t })
    leg(p, 'L', 1, { ankle: foot(p, 'L').clone().add(V(one ? -0.03 : stance)), out, knee: V(Math.sin(rad(out)), 0, Math.cos(rad(out))) })
    if (one) { const a = rad(lerp(4, lean + 4, t)); leg(p, 'R', -1, { ankle: joint(p, 'upperleg01.R').clone().add(V(0, -Math.cos(a), -Math.sin(a)).multiplyScalar(legOf(p, 'R') * 0.97)), up: lerp(10, lean + 8, t), out: 0, knee: V(0, -Math.sin(a), Math.cos(a)) }) } else leg(p, 'R', -1, { ankle: foot(p, 'R').clone().add(V(-stance)), out, knee: V(-Math.sin(rad(out)), 0, Math.cos(rad(out))) })
    const sh = shoulder(p, 'L'), kn = joint(p, 'lowerleg01.L'), l = armOf(p, 'L') + 0.055
    if (tool === 'db') return both((S, k) => { const x = shoulder(p, S), z = Math.max(x.z, kn.z + 0.11), at = V(k * 0.17, x.y - Math.sqrt(l * l - Math.min(0.12, (z - x.z) ** 2) - (x.x - k * 0.17) ** 2), z); hand(p, S, k, { at, f: V(0, -1, 0), palm: V(0, 0, -1), pole: V(k * 0.6, 0, -1) }); place(g[S], at) })
    const z = tool === 'kb' ? lerp(0.24, 0.1, t) : Math.max(kn.z + 0.075, foot(p, 'L').z + 0.1), low = tool === 'kb' ? 0.245 : floor, at = V(0, Math.max(low, sh.y - Math.sqrt(Math.max(0.01, l * l - (z - sh.z) ** 2 - (grip - sh.x) ** 2))), z)
    if (tool === 'kb') g.b.position.copy(at); else place(g.b, at)
    grab(p, at, grip, { f: V(0, -1, 0.05), palm: V(0, 0, -1), pole: (k) => V(k * 0.6, 0, -1) })
  },
})
const shrug = (tool) => ({
  cam: cam([2.6, 1.4, -4.0], [0, 0.93, 0], 25, [2, 3.8, -2.4]), setup(g) { if (tool === 'bar') { g.b = barbell(0.19); g.add(g.b) } else pair(g, 0.062) },
  pose(p, s, g) { stand(p); const y = 0.065 * s; if (tool === 'bar') { const sh = shoulder(p, 'L').clone(), at = V(0, sh.y - armOf(p, 'L') - 0.03 + y, sh.z + 0.13); place(g.b, at); return grab(p, at, 0.26, { f: V(0, -1, 0), palm: V(0, 0, -1), pole: (k) => V(k * 0.6, 0, -1), shrug: 15 * s }) } both((S, k) => { const sh = shoulder(p, S), at = sh.clone().add(V(k * 0.07, -(armOf(p, S) + 0.045) + y, 0.02)); const h = hand(p, S, k, { at, f: V(0, -1, 0), palm: V(-k), pole: V(k * 0.12, 0, -1), shrug: 15 * s }); place(g[S], at, h.axis) }) },
})
// ---- Pulling
const pullUp = ({ grip, under, neutral, knees }) => ({
  cam: knees ? cam([4.6, 1.5, 2.2], [0, 1.35, 0.1], 29) : cam([-1.5, 1.35, -5.6], [0, 1.3, 0], 28, [-2, 3.8, -3]),
  setup(g) { const b = bar(1.7); b.position.y = 2.3; g.add(b, post(0.85, 0, 2.33), post(-0.85, 0, 2.33)); if (neutral) for (const k of [1, -1]) { const h = bar(0.3); h.rotation.y = Math.PI / 2; h.position.set(k * grip, 2.3, 0.12); g.add(h) } },
  pose(p, s) {
    const h = p.b.root.head, x = p.b['upperarm01.L'].head, l = armOf(p, 'L'), z = neutral ? 0.12 : 0, low = 2.3 - Math.sqrt((l + 0.18) ** 2 - (grip - x.x) ** 2) - x.y
    if (knees) { trunk(p, { hip: V(0, h.y + low, h.z + 0.05 * s), lean: -12 * s, curl: 14 * s, head: 6 }); const a = rad(lerp(4, 102, s)), b = rad(lerp(4, 8, s)); both((S, k) => { const th = joint(p, `upperleg01.${S}`); leg(p, S, k, { ankle: th.clone().add(V(-k * 0.02, -Math.cos(a), Math.sin(a)).multiplyScalar(limb(p, `upperleg01.${S}`, `lowerleg01.${S}`))).add(V(0, -Math.cos(b), -Math.sin(b)).multiplyScalar(limb(p, `lowerleg01.${S}`, `foot.${S}`) * 0.99)), up: 38, out: 0, knee: FWD }) }) }
    else { trunk(p, { hip: V(0, h.y + lerp(low, 2.3 - 0.13 - x.y, s), h.z + z - lerp(0.02, 0.17, s)), lean: lerp(0, -14, s), curl: -6 * s, head: lerp(-4, 6, s) }); both((S, k) => { const th = joint(p, `upperleg01.${S}`), a = limb(p, `upperleg01.${S}`, `lowerleg01.${S}`), m = limb(p, `lowerleg01.${S}`, `foot.${S}`); leg(p, S, k, { ankle: th.clone().add(V(-k * 0.02, -0.998 * a - 0.79 * m, 0.07 * a - 0.62 * m)), up: 62, out: 0 }) }) }
    both((S, k) => hand(p, S, k, { at: V(k * grip, 2.3, z), f: V(0, 1, 0.1), palm: neutral ? V(-k) : V(0, 0, under ? -1 : 1), pole: under || neutral ? V(k * 0.35, -0.7, 0.8 - 0.5 * s) : V(k, -0.75, lerp(0.1, -0.25, s)), r: 0.016 }))
  },
})
const pulldown = ({ grip, under, neutral }) => ({
  cam: cam([2.5, 1.6, -4.3], [0, 1.0, 0.05], 28, [2, 3.8, -2.6]),
  setup(g) { const b = box(0.4, 0.08, 0.36), l = box(0.1, 0.38, 0.3), r = bar(0.5, 0.05); b.position.set(0, 0.4, -0.02); l.position.set(0, 0.19, -0.02); r.position.set(0, 0.66, 0.26); r.children.forEach((c) => (c.material = rubber)); g.add(b, l, r, post(0, 0.78, 2.35)); const t = bar(0.5, 0.03); t.rotation.y = Math.PI / 2; t.position.set(0, 2.32, 0.55); g.add(t); g.c = cable(); g.b = bar(neutral ? grip * 2 + 0.1 : 1.15, 0.015); g.add(g.c, g.b); if (neutral) for (const k of [1, -1]) { const h = bar(0.15, 0.016); g['h' + k] = h; h.rotation.y = Math.PI / 2; g.add(h) } },
  pose(p, s, g) {
    trunk(p, { hip: V(0, 0.545, -0.05), lean: lerp(-4, -16, s), head: lerp(-6, 6, s) }); both((S, k) => leg(p, S, k, { ankle: V(k * 0.17, foot(p, S).y, 0.36), out: 10, knee: V(k * 0.2, 1, 1) }))
    const sh = shoulder(p, 'L'), l = armOf(p, 'L') + 0.14, at = V(0, lerp(sh.y + Math.sqrt(l * l - (grip - sh.x) ** 2 - 0.02), sh.y + 0.02, s), sh.z + lerp(0.14, 0.2, s)); place(g.b, at.clone().add(V(0, neutral ? 0.05 : 0, 0))); pull(g.c, V(0, 2.3, 0.3), at.clone().add(V(0, neutral ? 0.05 : 0, 0)))
    both((S, k) => { const a = at.clone().add(V(k * grip)); hand(p, S, k, { at: a, f: Y, palm: neutral ? V(-k) : V(0, 0, under ? -1 : 1), pole: under || neutral ? V(k * 0.3, -1, 0.35 - 0.5 * s) : V(k, -0.9, -0.1 * s), r: 0.016 }); if (neutral) { g['h' + k].position.copy(a) } })
  },
})
const row = ({ lean = 62, grip = 0.27, under, floor }) => ({
  cam: cam([3.9, 1.5, -2.6], [0, 0.72, 0.1], 25, [2.4, 3.6, -1.6]), setup(g) { g.b = barbell(0.2); g.add(g.b) },
  pose(p, s, g) {
    const h = p.b.root.head, T = V(0, Math.cos(rad(lean)), Math.sin(rad(lean))), N = V(0, -T.z, T.y); trunk(p, { hip: V(0, h.y - (floor ? 0.2 : 0.1), h.z - (floor ? 0.32 : 0.25)), lean, head: -lean * 0.4 }); both((S, k) => leg(p, S, k, { out: 8 }))
    const sh = shoulder(p, 'L'), l = armOf(p, 'L') + 0.05, z = sh.z - 0.03, a = V(0, Math.max(floor ? 0.2 : 0, sh.y - Math.sqrt(l * l - (grip - sh.x) ** 2)), z), b = V(0, sh.y, sh.z).addScaledVector(T, -0.27).addScaledVector(N, 0.2), at = mix(a, b, s); place(g.b, at)
    grab(p, at, grip, { f: V(0, -1, 0.1 * s), palm: V(0, 0, under ? 1 : -1), pole: (k) => V(k * (under ? 0.25 : 0.7), 1, -0.7) })
  },
})
const cableRow = ({ grip, under }) => ({
  cam: cam([3.4, 1.5, -2.9], [0, 0.6, 0.35], 28, [2.4, 3.6, -1.6]), setup(g) { const b = box(0.36, 0.08, 0.7), l = box(0.12, 0.24, 0.6), f = box(0.5, 0.34, 0.05); b.position.set(0, 0.28, 0.1); l.position.set(0, 0.12, 0.1); f.position.set(0, 0.3, 0.87); g.add(b, l, f, post(0, 1.25, 1.3)); g.c = cable(); g.b = bar(grip * 2 + 0.2, 0.015); g.add(g.c, g.b) },
  pose(p, s, g) {
    trunk(p, { hip: V(0, 0.425, -0.1), lean: lerp(12, -6, s), head: lerp(-8, 2, s) }); both((S, k) => leg(p, S, k, { ankle: V(k * 0.13, 0.26, 0.69), out: 4, up: -78, knee: V(0, 1, 0.2) }))
    const sh = shoulder(p, 'L'), l = armOf(p, 'L') + 0.04, at = V(0, lerp(sh.y - 0.2, sh.y - 0.27, s), lerp(sh.z + Math.sqrt(l * l - 0.04 - (grip - sh.x) ** 2), sh.z + 0.17, s)); place(g.b, at); pull(g.c, V(0, 0.62, 1.22), at)
    grab(p, at, grip, { f: V(0, -0.1, 1), palm: V(0, under ? 1 : -1, 0), pole: (k) => V(k * (under ? 0.2 : 1), -0.4, -1) })
  },
})
// ---- Curls and pushdowns
const curl = ({ tool = 'bar', grip = 0.23, over, alt, seat, cableAt }) => ({
  cam: seat ? cam([3.6, 1.3, 3.0], [0, 0.72, 0], 25) : cam([2.3, 1.2, 4.2], [0, 0.93, 0], 25),
  setup(g) { if (seat) bench(g); if (tool === 'db') pair(g); else { g.b = tool === 'ez' ? ez() : tool === 'cable' ? bar(0.7, 0.015) : barbell(0.15, 1.8); g.add(g.b) } if (cableAt) { g.c = cable(); g.add(g.c, post(0, 0.75, 1.9)) } },
  pose(p, s, g) {
    if (seat) sit(p, g, seat); else stand(p)
    both((S, k) => {
      const t = alt && k < 0 ? 1 - s : s, sh = shoulder(p, S), l1 = limb(p, `upperarm01.${S}`, `lowerarm01.${S}`), l2 = limb(p, `lowerarm01.${S}`, `wrist.${S}`) + 0.08, a = rad(lerp(over ? 14 : 10, over === 'hammer' ? 128 : 130, t)), db = tool === 'db'
      const at = V(db ? sh.x + k * 0.05 : k * grip, sh.y - l1 * 0.985 - Math.cos(a) * l2, sh.z + 0.03 + 0.03 * t + Math.sin(a) * l2), f = V(0, -Math.cos(a), Math.sin(a)), sup = V(0, Math.sin(a), Math.cos(a))
      const palm = over === 'hammer' ? V(-k) : over ? sup.negate() : db ? sup.multiplyScalar(0.15 + t).add(V(-k * (1 - t))) : sup
      const h = hand(p, S, k, { at, f, palm, pole: V(k * (grip > 0.3 ? 0 : 0.2), -0.3, -1), r: 0.016 }); if (db) place(g[S], at, h.axis); else { const c = V(0, at.y, at.z); place(g.b, c); if (g.c) pull(g.c, V(0, 0.12, 0.72), c) }
    })
  },
})
const pushdown = ({ grip = 0.15, under, rope }) => ({
  cam: cam([3.9, 1.35, -1.6], [0, 1.05, 0.15], 28, [2.6, 3.6, -1]), setup(g) { g.add(post(0, 0.8, 2.25)); g.c = cable(); g.add(g.c); if (rope) { for (const S of ['L', 'R']) { g[S] = bar(0.13, 0.014); g['c' + S] = cable(); g.add(g[S], g['c' + S]) } } else { g.b = bar(grip * 2 + 0.16, 0.015); g.add(g.b) } },
  pose(p, s, g) {
    stand(p, { lean: 8, head: -4 }); const sh = shoulder(p, 'L'), l1 = limb(p, 'upperarm01.L', 'lowerarm01.L'), l2 = limb(p, 'lowerarm01.L', 'wrist.L') + 0.08, a = rad(lerp(112, 12, s)), y = sh.y - l1 * 0.985 - Math.cos(a) * l2, z = sh.z + 0.01 + Math.sin(a) * l2, top = V(0, 2.2, 0.66), f = V(0, -Math.cos(a), Math.sin(a)), knot = V(0, y + 0.13, z + 0.02)
    pull(g.c, top, rope ? knot : V(0, y, z)); if (!rope) place(g.b, V(0, y, z))
    both((S, k) => { const at = V(k * (rope ? lerp(0.06, 0.17, s) : grip), y, z), n = V(0, -Math.sin(a), -Math.cos(a)); const h = hand(p, S, k, { at, f, palm: rope ? V(-k) : under ? n.negate() : n, pole: V(k * 0.25, -0.2, -1), r: 0.015 }); if (rope) { place(g[S], at, h.axis); pull(g['c' + S], knot, at) } })
  },
})
// ---- Push-ups and planks: a straight body turning on the toes (or knees)
const plank = ({ grip = 0.27, hands = 0, feet = 0, knees, diamond, still }) => ({
  cam: cam([4.1, 0.95, 2.0], [0, 0.3 + (hands + feet) / 4, 0.72], hands || feet ? 20 : 17.5), setup(g) { if (hands) { const b = block(0.9, hands, 0.36); b.position.z = 1.15; g.add(b) } if (feet) { const b = block(0.6, feet, 0.4); b.position.z = -0.12; g.add(b) } },
  pose(p, s) {
    const B = p.b, x = B['upperarm01.L'].head, l = armOf(p, 'L'), piv = knees ? B['lowerleg01.L'].head : B['foot.L'].head, A = knees ? V(0, 0.06, 0.1) : onBall(p, 'L', V(0.09, feet, 0), 66), D = Math.hypot(x.y - piv.y, x.z - piv.z), top = still ? limb(p, 'upperarm01.L', 'lowerarm01.L') + 0.035 : hands + Math.sqrt((l + 0.02) ** 2 - (grip - x.x) ** 2), low = hands + 0.16
    const e = (t) => Math.asin((lerp(top, low, t) - A.y) / D), z = (t) => A.z + Math.cos(e(t)) * D, a = 90 - e(still ? 0.004 * s : s) * 57.3, R = Q(X, a), go = (v) => V(v.x, v.y - piv.y, v.z - piv.z).applyQuaternion(R).add(V(0, A.y, A.z))
    trunk(p, { hip: go(B.root.head), lean: a, head: -a * 0.12 })
    both((S, k) => leg(p, S, k, knees ? { ankle: go(B[`lowerleg01.${S}`].head).add(V(0, 0.2, -0.33)), up: 120, out: 0, knee: V(0, -1, 0.2) } : { ankle: onBall(p, S, V(k * 0.09, feet, 0), 66), up: 66, out: 0, flat: true, knee: V(0, -1, 0.3) }))
    if (still) return both((S, k) => { const sh = shoulder(p, S); hand(p, S, k, { at: V(k * 0.13, 0.04, sh.z + limb(p, `lowerarm01.${S}`, `wrist.${S}`) + 0.02), f: V(-k * 0.2, 0, 1), palm: V(-k, -0.2, 0), pole: V(k * 0.1, -1, -0.1), fist: 0.9 }) })
    both((S, k) => hand(p, S, k, { at: V(k * grip, hands + 0.03, z(0.6) - 0.05), f: diamond ? V(-k * 0.75, 0, 1) : V(-k * 0.05, 0, 1), palm: V(0, -1, 0), pole: V(k * (diamond ? 0.5 : grip > 0.35 ? 1.4 : 0.7), 0.3, -1), open: true }))
  },
})
// ---- Floor core work
const floorCam = cam([3.9, 1.4, 1.5], [0, 0.32, 0.05], 26)
const behindHead = (p) => both((S, k) => { const h = p.b.head, at = h.p.clone().add(V(k * 0.085, 0.05, -0.02).applyQuaternion(h.q)); hand(p, S, k, { at, f: V(-k * 0.8, 0.5, -0.35).applyQuaternion(h.q), palm: V(-k * 0.4, 0, 1).applyQuaternion(h.q), pole: V(k, 0.2, 0.1).applyQuaternion(h.q), open: true }) })
const twist = (p, yaw) => { const ax = Y.clone().applyQuaternion(p.b.spine01.q); for (const n of ['spine04', 'spine03', 'spine02', 'spine01']) p.turn(n, Q(ax, yaw / 4)); p.solve() }
const HIP = V(0, 0.105, 0)
const atSides = (p) => both((S, k) => { const sh = shoulder(p, S); hand(p, S, k, { at: V(sh.x + k * 0.14, 0.035, sh.z + 0.5), f: V(k * 0.1, -0.02, 1), palm: V(0, -1, 0), pole: V(k, 0.1, -0.2), open: true }) })
const legLine = (p, S, k, deg, up = -60) => { const a = rad(deg); leg(p, S, k, { ankle: joint(p, `upperleg01.${S}`).clone().add(V(0, Math.sin(a), Math.cos(a)).multiplyScalar(legOf(p, S) * 0.985)), up, out: 0, knee: V(0, Math.cos(a), -Math.sin(a)) }) }
const allFours = (p, t, kick) => {
  trunk(p, { hip: V(0, 0.51, -0.18), lean: 84, head: -18 }); const th = joint(p, 'upperleg01.L'), a = limb(p, 'upperleg01.L', 'lowerleg01.L'), m = limb(p, 'lowerleg01.L', 'foot.L'), down = V(0, 0.075 - th.y, -m * 0.97)
  leg(p, 'L', 1, { ankle: th.clone().add(down), up: 170, out: 0, knee: V(0, -1, 0.5) }); const r = joint(p, 'upperleg01.R'), to = kick ? V(0, 0.06 + m * 0.98, -a) : V(0, 0.03, -(a + m) * 0.98)
  leg(p, 'R', -1, { ankle: r.clone().add(mix(down, to, t)).add(V(0, 0.05 * Math.sin(Math.PI * t), kick ? 0 : 0.05 * Math.sin(Math.PI * t))), up: lerp(170, kick ? 190 : 95, t), out: 0, knee: V(0, -1, lerp(0.5, kick ? -0.4 : 0.1, t)) })
  both((S, k) => { const sh = shoulder(p, S), g = V(sh.x + k * 0.02, 0.03, sh.z + 0.02), t2 = k > 0 && !kick ? t : 0, d = armOf(p, S) * 0.97; hand(p, S, k, { at: g.lerp(V(sh.x + k * 0.03, sh.y + 0.03, sh.z + d), t2).add(V(0, 0, 0.1 * Math.sin(Math.PI * t2))), f: FWD, palm: V(-k * t2, -1 + t2, 0), pole: V(k * 0.6, -0.2 * t2, -1 + t2), open: true }) })
}
// ---- Shoulders
const up2 = (p, g, s, o) => both((S, k) => { const sh = shoulder(p, S), at = V(lerp(sh.x + k * o.x0, sh.x - k * 0.05, s), lerp(sh.y + o.y0, sh.y + armOf(p, S) + 0.17, s), sh.z + lerp(o.z0, 0.04, s)); const h = hand(p, S, k, { at, f: Y, palm: o.palm(k, s), pole: o.pole(k, s) }); place(g[S], at, h.axis) })

const LIST = {
  bench_press_wide: press({ grip: 0.5 }), bench_press_close: press({ grip: 0.19 }), decline_bench_press: press({ on: 'decline' }), floor_press: press({ on: 'floor', grip: 0.33 }),
  dumbbell_floor_press: press({ on: 'floor', tool: 'db' }), decline_dumbbell_press: press({ on: 'decline', tool: 'db' }), dumbbell_bench_press_neutral: press({ tool: 'db', neutral: true }), dumbbell_bench_press_single: press({ tool: 'db', one: true }),
  incline_dumbbell_press_neutral: press({ on: 'incline', tool: 'db', neutral: true }), incline_bench_press_close: press({ on: 'incline', grip: 0.19 }),
  incline_dumbbell_fly: { cam: cam([2.7, 1.6, 3.8], [0, 0.78, 0], 26), setup(g) { bench(g); pair(g) }, pose(p, s, g) { sit(p, g, -52); const a = rad(lerp(80, 6, s)), d = Math.sin(a), u = Math.cos(a); both((S, k) => { const at = shoulder(p, S).clone().addScaledVector(V(k * d, u, 0), armOf(p, S) * lerp(0.93, 0.99, s) + 0.05).add(V(0, 0, 0.07)); const h = hand(p, S, k, { at, f: V(k * d, u + 0.25 * d, 0), palm: V(-k * u, d, 0), pole: V(k * u, -d, 0) }); place(g[S], at, h.axis) }) } },
  skull_crusher: skull('ez'), barbell_skull_crusher: skull('bar', 0.17), dumbbell_skull_crusher: skull('db'),
  front_squat: squat({ hold: 'front', lean: 18, back: 0.17, depth: 0.42 }), low_bar_squat: squat({ hold: 'low', lean: 46, back: 0.3, depth: 0.46, stance: 0.06, out: 26 }), box_squat: squat({ hold: 'back', lean: 40, back: 0.34, depth: 0.505, stance: 0.07, out: 26, seat: 0.38 }), air_squat: squat({ hold: 'air', lean: 34 }), overhead_squat: squat({ hold: 'over', lean: 24, back: 0.2, stance: 0.05, out: 26 }),
  sumo_deadlift: hinge({ lean: 46, back: 0.16, drop: 0.38, stance: 0.24, out: 42, grip: 0.14, floor: 0.225, up: true }), stiff_leg_deadlift: hinge({ lean: 86, back: 0.24, drop: 0.02 }), dumbbell_romanian_deadlift: hinge({ tool: 'db' }), single_leg_romanian_deadlift: hinge({ tool: 'db', one: true, lean: 74, back: 0.1, drop: 0.03 }), kettlebell_deadlift: hinge({ tool: 'kb', lean: 52, back: 0.3, drop: 0.32, stance: 0.07, out: 18, grip: 0.035, up: true }),
  good_morning: { cam: cam([4.3, 1.2, -1.9], [0, 0.9, 0.1], 27, [2.4, 3.6, -1.6]), setup(g) { g.b = barbell(0.18); g.add(g.b) }, pose(p, s, g) { const h = p.b.root.head; trunk(p, { hip: V(0, h.y - lerp(0.005, 0.07, s), h.z - lerp(0.01, 0.26, s)), lean: lerp(3, 72, s), head: -30 * s }); both((S, k) => leg(p, S, k, { out: 8 })); const r = p.b.spine01.q, R = (x, y, z) => V(x, y, z).applyQuaternion(r), at = joint(p, 'neck01').clone().add(R(0, -0.035, -0.085)); place(g.b, at); grab(p, at, 0.42, { f: R(0, 1, -0.35), palm: R(0, 0.1, 1), pole: (k) => R(k * 0.25, -1, -0.5) }) } },
  barbell_shrug: shrug('bar'), dumbbell_shrug: shrug('db'),
  kettlebell_swing: { cam: cam([4.4, 1.15, 1.5], [0, 0.9, 0.15], 27), seconds: 2.6, setup(g) { g.b = kettlebell(); g.add(g.b) }, pose(p, s, g) { const h = p.b.root.head, t = 1 - s; trunk(p, { hip: V(0, h.y - lerp(0.005, 0.12, t), h.z - lerp(0, 0.26, t)), lean: lerp(-2, 62, t), head: -26 * t }); both((S, k) => leg(p, S, k, { ankle: foot(p, S).clone().add(V(k * 0.07)), out: 16, knee: V(k * 0.3, 0, 1) })); const c = mix(shoulder(p, 'L'), shoulder(p, 'R'), 0.5), a = rad(lerp(-24, 84, s)), d = V(0, -Math.cos(a), Math.sin(a)), at = c.clone().addScaledVector(d, armOf(p, 'L') * 0.93); g.b.position.copy(at); g.b.quaternion.setFromUnitVectors(V(0, -1, 0), d); grab(p, at, 0.035, { f: d, palm: V(0, -Math.sin(a), -Math.cos(a)), pole: (k) => V(k, 0, -0.3) }) } },
  chin_up: pullUp({ grip: 0.2, under: true }), pull_up_wide: pullUp({ grip: 0.5 }), pull_up_neutral: pullUp({ grip: 0.22, neutral: true }), hanging_knee_raise: pullUp({ grip: 0.24, knees: true }),
  lat_pulldown_wide: pulldown({ grip: 0.5 }), lat_pulldown_supinated: pulldown({ grip: 0.2, under: true }), lat_pulldown_close: pulldown({ grip: 0.12 }), lat_pulldown_neutral: pulldown({ grip: 0.2, neutral: true }),
  straight_arm_pulldown: { cam: cam([3.5, 1.5, -2.8], [0, 1.0, 0.3], 28, [2.4, 3.6, -1.6]), setup(g) { g.add(post(0, 1.35, 2.25)); g.c = cable(); g.b = bar(0.6, 0.015); g.add(g.c, g.b) }, pose(p, s, g) { stand(p, { lean: 24, head: -12, hip: p.b.root.head.clone().add(V(0, -0.03, -0.1)) }); const sh = shoulder(p, 'L'), a = rad(lerp(122, 14, s)), d = V(0, -Math.cos(a), Math.sin(a)), at = V(0, sh.y, sh.z).addScaledVector(d, armOf(p, 'L') * 0.96 + 0.05); place(g.b, at); pull(g.c, V(0, 2.18, 1.2), at); grab(p, at, 0.2, { f: d, palm: V(0, -Math.sin(a), -Math.cos(a)), pole: (k) => V(k, 0.2, -0.3) }) } },
  barbell_row_underhand: row({ lean: 52, grip: 0.23, under: true }), pendlay_row: row({ lean: 80, grip: 0.32, floor: true }), seated_cable_row_wide: cableRow({ grip: 0.36 }), seated_cable_row_underhand: cableRow({ grip: 0.2, under: true }),
  barbell_curl_wide: curl({ grip: 0.34 }), barbell_curl_close: curl({ grip: 0.12 }), ez_bar_curl: curl({ tool: 'ez', grip: 0.15 }), cable_bar_curl: curl({ tool: 'cable', grip: 0.2, cableAt: true }), alternating_dumbbell_curl: curl({ tool: 'db', alt: true }), dumbbell_reverse_curl: curl({ tool: 'db', over: true }), incline_dumbbell_curl: curl({ tool: 'db', seat: -38 }), seated_hammer_curl: curl({ tool: 'db', seat: -6, over: 'hammer' }),
  rope_pushdown: pushdown({ rope: true }), reverse_grip_pushdown: pushdown({ grip: 0.17, under: true }), v_bar_pushdown: pushdown({ grip: 0.07 }),
  triceps_kickback: { cam: cam([4.0, 1.4, -1.3], [0, 0.78, 0.1], 25, [2.6, 3.6, -1]), setup: (g) => pair(g), pose(p, s, g) { const h = p.b.root.head, L = 66, T = V(0, Math.cos(rad(L)), Math.sin(rad(L))); trunk(p, { hip: V(0, h.y - 0.09, h.z - 0.25), lean: L, head: -24 }); both((S, k) => leg(p, S, k, { out: 6 })); both((S, k) => { const sh = shoulder(p, S), el = sh.clone().addScaledVector(T, -limb(p, `upperarm01.${S}`, `lowerarm01.${S}`)).add(V(k * 0.03, 0.03, 0)), a = rad(lerp(-12, 66, s)), f = V(0, -Math.cos(a), -Math.sin(a)), at = el.addScaledVector(f, limb(p, `lowerarm01.${S}`, `wrist.${S}`) + 0.08); const r = hand(p, S, k, { at, f, palm: V(-k), pole: V(k * 0.2, 1, -0.5) }); place(g[S], at, r.axis) }) } },
  arnold_press: { cam: cam([2.3, 1.4, 4.1], [0, 0.84, 0], 28), setup(g) { bench(g); pair(g, 0.06) }, pose(p, s, g) { sit(p, g, -8); up2(p, g, s, { x0: -0.03, y0: 0.08, z0: 0.24, palm: (k, t) => { const a = Math.PI * Math.min(1, t * 1.25); return V(-k * Math.sin(a), 0, -Math.cos(a)) }, pole: (k, t) => V(k * lerp(0.15, 1, t), -1, lerp(0.7, 0.2, t)) }) } },
  seated_barbell_press: { cam: cam([2.3, 1.4, 4.4], [0, 0.88, 0], 29), setup(g) { bench(g); g.b = barbell(0.17); g.add(g.b) }, pose(p, s, g) { sit(p, g, -8); const sh = shoulder(p, 'L'), at = V(0, lerp(sh.y + 0.02, sh.y + armOf(p, 'L') + 0.16, s), sh.z + lerp(0.18, 0.05, s)); place(g.b, at); grab(p, at, 0.3, { f: Y, palm: FWD, pole: (k) => V(k * lerp(0.4, 1, s), -1, 0.25) }) } },
  upright_row: { cam: cam([2.3, 1.3, 4.2], [0, 0.93, 0], 25), setup(g) { g.b = barbell(0.12); g.add(g.b) }, pose(p, s, g) { stand(p); const sh = shoulder(p, 'L'), at = V(0, lerp(sh.y - armOf(p, 'L') - 0.03, sh.y - 0.12, s), sh.z + lerp(0.12, 0.17, s)); place(g.b, at); grab(p, at, 0.2, { f: V(0, -1, 0.15 * s), palm: V(0, 0, -1), pole: (k) => V(k, lerp(0, 0.75, s), -0.15) }) } },
  seated_lateral_raise: { cam: cam([1.6, 1.4, 4.4], [0, 0.78, 0], 27), setup(g) { bench(g); pair(g) }, pose(p, s, g) { sit(p, g, -4); const a = rad(lerp(10, 86, s)); both((S, k) => { const f = V(k * Math.sin(a), -Math.cos(a), 0.12), at = shoulder(p, S).clone().addScaledVector(f, armOf(p, S) * 0.96 + 0.05); const h = hand(p, S, k, { at, f, palm: V(-k * Math.cos(a), -Math.sin(a), 0), pole: V(k * Math.cos(a), Math.sin(a) * 0.4, -1) }); place(g[S], at, h.axis) }) } },
  barbell_front_raise: { cam: cam([3.4, 1.2, 3.6], [0, 0.93, 0.1], 25), setup(g) { g.b = barbell(0.11, 1.7); g.add(g.b) }, pose(p, s, g) { stand(p, { lean: 1 }); const sh = shoulder(p, 'L'), a = rad(lerp(13, 90, s)), d = V(0, -Math.cos(a), Math.sin(a)), at = V(0, sh.y, sh.z).addScaledVector(d, armOf(p, 'L') * 0.98 + 0.045); place(g.b, at); grab(p, at, 0.21, { f: d, palm: V(0, -Math.sin(a), -Math.cos(a)), pole: (k) => V(k, 0.2, -0.4) }) } },
  thruster: { cam: cam([3.6, 1.25, 3.6], [0, 1.05, 0], 31), setup: (g) => pair(g, 0.06), pose(p, s, g) { const h = p.b.root.head, c = 1 - Math.min(1, s / 0.55), t = Math.max(0, (s - 0.45) / 0.55); trunk(p, { hip: V(0, lerp(h.y - 0.004, 0.42, c), h.z - lerp(0.01, 0.2, c)), lean: 22 * c, head: -12 * c }); both((S, k) => leg(p, S, k, { ankle: foot(p, S).clone().add(V(k * 0.03)), out: 20, knee: V(k * 0.42, 0, 1) })); up2(p, g, t, { x0: 0.02, y0: 0.07, z0: 0.13, palm: (k) => V(-k), pole: (k, u) => V(k * 0.45, -1, lerp(0.9, 0.3, u)) }) } },
  push_up_wide: plank({ grip: 0.42 }), push_up_diamond: plank({ grip: 0.06, diamond: true }), push_up_incline: plank({ hands: 0.42 }), push_up_decline: plank({ feet: 0.4 }), push_up_knee: plank({ knees: true }), plank: plank({ still: true }),
  triceps_dip: { cam: cam([3.6, 1.6, 3.9], [0, 1.22, 0], 26), setup(g) { for (const k of [1, -1]) { const b = bar(1); b.rotation.y = Math.PI / 2; b.position.set(k * 0.29, 1.12, 0); g.add(b, post(k * 0.29, -0.47, 1.12)) } }, pose(p, s) { const B = p.b, x = B['upperarm01.L'].head, u = x.clone().sub(B.root.head), y = lerp(1.12 + armOf(p, 'L') + 0.045, 1.12 + 0.24, s), lean = lerp(2, 8, s); trunk(p, { hip: V(0, y, lerp(0.02, 0.09, s)).sub(V(0, u.y, u.z).applyQuaternion(Q(X, lean))), lean }); both((S, k) => leg(p, S, k, { ankle: joint(p, `upperleg01.${S}`).clone().add(V(-k * 0.03, -legOf(p, S) * 0.95, 0.05)), up: 48, out: 0 })); both((S, k) => hand(p, S, k, { at: V(k * 0.29, 1.12, 0), f: V(k * 0.75, -0.6, 0), palm: V(0, -1, 0), pole: V(k * 0.05, 0.1, -1), r: 0.016 })) } },
  dumbbell_pullover: { cam: cam([3.9, 1.6, 1.0], [0, 0.66, -0.3], 25), setup(g) { flat(g); g.d = dumbbell(0.068); g.add(g.d) }, pose(p, s, g) { down(p); const m = mix(shoulder(p, 'L'), shoulder(p, 'R'), 0.5), a = rad(lerp(86, 2, s)), d = V(0, Math.cos(a), -Math.sin(a)), c = m.addScaledVector(d, armOf(p, 'L') * 0.94); place(g.d, c.clone().addScaledVector(d, 0.02), d); both((S, k) => hand(p, S, k, { at: c.clone().addScaledVector(d, -0.02).add(V(k * 0.05)), f: d.clone().add(V(-k * 0.25)), palm: V(-k), pole: V(k, Math.sin(a), 0.5), fist: 0.35, r: 0.012 })) } },
  sit_up: { cam: floorCam, pose(p, s) { trunk(p, { hip: HIP, lean: lerp(-88, -22, s), curl: 34 * Math.sin(Math.PI * Math.min(1, 0.12 + s * 0.88)), head: lerp(4, 10, s) }); both((S, k) => leg(p, S, k, { ankle: V(k * 0.12, foot(p, S).y, 0.46), out: 6, knee: V(k * 0.1, 1, 0.3) })); const r = p.b.spine01.q; both((S, k) => hand(p, S, k, { at: joint(p, 'spine01').clone().add(V(-k * 0.1, 0.0 + k * 0.025, 0.155).applyQuaternion(r)), f: V(-k, 0.45, 0.05).applyQuaternion(r), palm: V(0, 0, -1).applyQuaternion(r), pole: V(k * 0.4, -1, 0.35).applyQuaternion(r), open: true })) } },
  lying_leg_raise: { cam: floorCam, pose(p, s) { trunk(p, { hip: HIP, lean: -88, head: 4 }); both((S, k) => legLine(p, S, k, lerp(5, 86, s))); atSides(p) } },
  v_up: { cam: floorCam, pose(p, s) { trunk(p, { hip: HIP, lean: lerp(-88, -46, s), curl: 22 * s, head: 6 * s }); both((S, k) => legLine(p, S, k, lerp(3, 52, s))); both((S, k) => { const a = rad(lerp(80, -58, s)), sh = shoulder(p, S), d = V(0, Math.cos(a), -Math.sin(a)); hand(p, S, k, { at: sh.clone().addScaledVector(d, armOf(p, S) * 0.97), f: d, palm: V(-k), pole: V(k, 0, 0), open: true }) }) } },
  russian_twist: { cam: cam([2.9, 1.3, 3.3], [0, 0.38, 0.1], 24), pose(p, s) { trunk(p, { hip: HIP, lean: -42, curl: 14, head: 14 }); both((S, k) => leg(p, S, k, { ankle: V(k * 0.06, 0.24, 0.6), up: -18, out: 0, knee: V(0, 1, 0.1) })); twist(p, lerp(42, -42, s)); const m = mix(shoulder(p, 'L'), shoulder(p, 'R'), 0.5), a = rad(lerp(62, -62, s)), at = V(m.x + Math.sin(a) * 0.33, 0.27 + 0.08 * Math.cos(a), m.z + Math.cos(a) * 0.32 + 0.04), d = at.clone().sub(m).normalize(), side = Y.clone().cross(d).normalize(); both((S, k) => hand(p, S, k, { at: at.clone().addScaledVector(side, k * 0.018), f: d, palm: side.clone().multiplyScalar(-k), pole: side.clone().multiplyScalar(k).add(V(0, -0.5, 0)), open: true })) } },
  bicycle_crunch: { cam: floorCam, pose(p, s) { trunk(p, { hip: HIP, lean: -78, curl: 34, head: 8 }); const L = (S, k, t) => { const th = joint(p, `upperleg01.${S}`), a = limb(p, `upperleg01.${S}`, `lowerleg01.${S}`), m = limb(p, `lowerleg01.${S}`, `foot.${S}`), x = rad(lerp(112, 14, t)); leg(p, S, k, { ankle: th.clone().add(V(0, Math.sin(x) * a, Math.cos(x) * a)).add(V(0, lerp(-0.05, Math.sin(x) * m, t), lerp(m, Math.cos(x) * m, t) * 0.985)), up: -60, out: 0, knee: V(0, 1, -0.4) }) }; L('L', 1, s); L('R', -1, 1 - s); twist(p, lerp(-30, 30, s)); behindHead(p) } },
  bird_dog: { cam: cam([4.0, 1.2, 1.3], [0, 0.38, 0.02], 25), pose: (p, s) => allFours(p, s) }, donkey_kick: { cam: cam([-4.0, 1.2, -1.0], [0, 0.42, -0.05], 25, [-2.6, 3.6, -0.8]), pose: (p, s) => allFours(p, s, true) },
  single_leg_calf_raise: { cam: cam([4.4, 1.0, -1.7], [0, 1.02, 0.05], 26, [2.8, 3.6, -1.2]), setup(g) { const b = block(0.6, 0.16, 0.34); b.position.z = 0.17; g.add(b, post(0.24, 0.5, 1.5)) }, pose(p, s) { const up = lerp(-20, 42, s), h = p.b.root.head, f = foot(p, 'L'), a = onBall(p, 'L', V(0.05, 0.16, 0.045), up); trunk(p, { hip: V(0.0, h.y + a.y - f.y - 0.006, h.z + a.z - f.z + 0.02), lean: 1 }); leg(p, 'L', 1, { ankle: a, up, out: 0, flat: true }); const th = joint(p, 'upperleg01.R'); leg(p, 'R', -1, { ankle: th.clone().add(V(0, -0.6, -0.33)), up: 70, out: 0 }); hand(p, 'L', 1, { at: V(0.24, 1.22, 0.5), f: V(0, 0.2, 1), palm: V(-1), pole: V(0.6, -1, -0.3), r: 0.035, fist: 0.75 }); const sh = shoulder(p, 'R'); hand(p, 'R', -1, { at: sh.clone().add(V(-0.08, -0.6, 0.03)), f: V(0, -1, 0.05), palm: V(1), pole: V(-0.2, 0, -1), fist: 0.35, r: 0.03 }) } },
  reverse_lunge: { cam: cam([4.4, 1.1, 1.3], [0, 0.84, -0.12], 26), setup: (g) => pair(g), pose(p, s, g) { const h = p.b.root.head, f = foot(p, 'L'), t = Math.min(1, s * 1.15), up = 58 * t; trunk(p, { hip: V(0, lerp(h.y - 0.006, 0.53, s * s * 0.6 + s * 0.4), lerp(h.z, -0.3, s)), lean: 6 * s }); leg(p, 'L', 1, { ankle: V(0.1, f.y, f.z), out: 4 }); const b = onBall(p, 'R', V(-0.1, 0, lerp(foot(p, 'R').z + 0.13, -0.74, t)), up); leg(p, 'R', -1, { ankle: b.add(V(0, 0.09 * Math.sin(Math.PI * t), 0)), up, out: 0, flat: true }); hang(p, g) } },
  lateral_lunge: { cam: cam([1.4, 1.2, 4.9], [0.15, 0.86, 0], 27), setup(g) { g.d = dumbbell(0.065); g.add(g.d) }, pose(p, s, g) { const h = p.b.root.head, f = foot(p, 'L'), t = Math.min(1, s * 1.3), x = lerp(f.x, 0.62, t); trunk(p, { hip: V(lerp(0, 0.42, s), lerp(h.y - 0.006, 0.52, s), lerp(h.z, h.z - 0.2, s)), lean: 34 * s, head: -18 * s }); leg(p, 'L', 1, { ankle: V(x, f.y + 0.07 * Math.sin(Math.PI * t), f.z), out: 14, knee: V(0.25, 0, 1) }); leg(p, 'R', -1, { ankle: foot(p, 'R').clone().add(V(-0.05)), out: 8 }); const r = p.b.spine01.q, up = Y.clone().applyQuaternion(r), c = joint(p, 'spine01').clone().add(V(0, -0.02, 0.25).applyQuaternion(r)); place(g.d, c, up); both((S, k) => hand(p, S, k, { at: c.clone().addScaledVector(up, 0.045).add(V(k * 0.052)), f: V(-k * 0.25, 0.8, 0.55).applyQuaternion(r), palm: V(-k, 0, 0.1).applyQuaternion(r), pole: V(k * 0.35, -1, 0.1), fist: 0.35, r: 0.012 })) } },
  barbell_glute_bridge: { cam: cam([3.5, 1.2, 2.9], [0, 0.26, 0.05], 23), setup(g) { g.b = barbell(0.17); g.add(g.b) }, pose(p, s, g) { const B = p.b, a = lerp(-88, -115, s), R = Q(X, a), c = V(0, B['upperarm01.L'].head.y - 0.02, B.spine01.head.z - 0.085); trunk(p, { hip: B.root.head.clone().sub(c).applyQuaternion(R).add(V(0, 0.012, -0.5)), lean: a, curl: 5 * s, head: lerp(4, 20, s) }); both((S, k) => leg(p, S, k, { ankle: V(k * 0.14, foot(p, S).y, 0.5), out: 8, knee: V(k * 0.12, 1, 0.3) })); const at = joint(p, 'root').clone().add(V(0, -0.01, 0.165).applyQuaternion(R)); place(g.b, at); grab(p, at, 0.36, { f: V(0, -0.1, 1), palm: V(0, -1, -0.1), pole: (k) => V(k, 0.3, -0.6) }) } },
}
export const VARIANTS = Object.fromEntries(Object.entries(LIST).map(([id, m]) => [id, { ...glow(id), ...m }]))
