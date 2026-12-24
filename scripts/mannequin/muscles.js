// Which skin belongs to which muscle: soft ellipsoids placed on the rest pose, relative to the joints.
import { V, mix } from './body.js'
export function glowOf(p, B, hot, warm) {
  const zones = zonesOf(B), out = new Float32Array((p.length / 3) * 2)
  ;[hot, warm].forEach((names, c) => {
    for (const n of names) for (const z of zones[n] ?? bad(n)) for (let i = 0; i < p.length; i += 3) for (const s of [1, -1]) {
      const d = V(p[i] * s, p[i + 1], p[i + 2]).sub(z.at), k = Math.hypot(d.dot(z.x) / z.r[0], d.dot(z.y) / z.r[1], d.dot(z.z) / z.r[2])
      const a = Math.min(1, Math.max(0, (1.12 - k) / 0.34)), o = (i / 3) * 2 + c
      out[o] = Math.max(out[o], a * a * (3 - 2 * a))
    }
  })
  return out
}
const bad = (n) => { throw new Error('no zone ' + n) }
function zonesOf(B) {
  const h = (n) => B[n + '.L'].head, sh = h('upperarm01'), el = h('lowerarm01'), wr = h('wrist'), hip = h('upperleg01'), kn = h('lowerleg01'), an = h('foot')
  // An ellipsoid along the line a-b (length axis x), with y to the front
  const on = (a, b, t, half, front, out, wide, deep) => {
    const x = b.clone().sub(a).normalize(), y = V(0, 0, 1); y.addScaledVector(x, -y.dot(x)).normalize(); const z = x.clone().cross(y); if (z.x < 0) z.negate()
    return { at: mix(a, b, t).addScaledVector(y, front).addScaledVector(z, out), x, y, z, r: [half * a.distanceTo(b), deep, wide] }
  }
  const box = (x, y, z, rx, ry, rz) => ({ at: V(x, y, z), x: V(1), y: V(0, 1), z: V(0, 0, 1), r: [rx, ry, rz] })
  const chest = sh.y - 0.07, waist = B.root.head.y + 0.12
  return {
    biceps: [on(sh, el, 0.62, 0.36, 0.045, 0, 0.055, 0.05)],
    triceps: [on(sh, el, 0.55, 0.44, -0.05, 0, 0.06, 0.05)],
    forearm: [on(el, wr, 0.28, 0.42, 0.02, 0, 0.07, 0.07)],
    delts: [on(sh, el, 0.12, 0.34, 0, 0.03, 0.085, 0.09)],
    chest: [box(0.1, chest, sh.z + 0.12, 0.115, 0.085, 0.1)],
    lats: [box(0.125, chest - 0.13, sh.z - 0.06, 0.075, 0.17, 0.09)],
    traps: [box(0.05, chest + 0.08, sh.z - 0.11, 0.09, 0.13, 0.08)],
    abs: [box(0.03, waist + 0.06, sh.z + 0.14, 0.06, 0.2, 0.09)],
    obliques: [box(0.135, waist + 0.03, sh.z + 0.04, 0.055, 0.14, 0.11)],
    lower_back: [box(0.04, waist, sh.z - 0.1, 0.05, 0.13, 0.08)],
    glutes: [box(0.09, hip.y + 0.0, hip.z - 0.11, 0.1, 0.11, 0.09)],
    quads: [on(hip, kn, 0.55, 0.46, 0.06, 0, 0.085, 0.075)],
    hamstrings: [on(hip, kn, 0.6, 0.42, -0.07, 0, 0.08, 0.065)],
    calves: [on(kn, an, 0.28, 0.3, -0.05, 0, 0.065, 0.06)],
  }
}
