import * as THREE from 'three'

/** Where the anatomical head is cut away (world metres) and replaced by this sculpted one. */
export const HEAD_CUT_Y = 1.53

const CENTER = new THREE.Vector3(0, 1.598, 0.05)
const R = new THREE.Vector3(0.074, 0.111, 0.097)

const bump = (d2: number, w: number) => Math.exp(-d2 / (w * w))

/**
 * A calm, featureless-but-human head: skull, brow, nose, cheekbones and jaw
 * sculpted from a sphere. It replaces the raw anatomical face, which reads as
 * a skull at app scale.
 */
export function sculptHead(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 128, 96)
  const p = geo.getAttribute('position')
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i) // unit sphere: x right, y up, z front
    const { x, y, z } = v
    let sx = 1
    let sy = 1
    let sz = 1
    // Jaw and chin: narrower and slightly forward below the cheekbones.
    if (y < 0) {
      const t = THREE.MathUtils.smoothstep(-y, 0.05, 1)
      sx *= 1 - 0.3 * t
      sz *= z > 0 ? 1 - 0.12 * t : 1 - 0.45 * t
    }
    // Back of the skull is fuller.
    if (z < 0 && y > -0.3) sz *= 1.06
    // Temples slightly flatter.
    sx *= 1 - 0.05 * bump((y - 0.25) ** 2, 0.3)
    let px = x * R.x * sx
    let py = y * R.y * sy
    let pz = z * R.z * sz
    if (z > 0) {
      const front = Math.max(0, z)
      // Nose.
      pz += 0.021 * bump(x * x * 9 + ((y + 0.12) * 2.4) ** 2, 0.33) * front
      // Brow ridge.
      pz += 0.007 * bump(((y - 0.2) * 5) ** 2 + (x * 1.2) ** 2 * 0.6, 1) * front
      // Eye sockets.
      pz -= 0.008 * bump((Math.abs(x) - 0.36) ** 2 * 18 + ((y - 0.06) * 6) ** 2, 1) * front
      // Cheekbones.
      px += Math.sign(x) * 0.002 * bump((Math.abs(x) - 0.55) ** 2 * 10 + ((y + 0.05) * 5) ** 2, 1)
      // Lips and chin.
      pz += 0.006 * bump(x * x * 14 + ((y + 0.5) * 7) ** 2, 1) * front
      pz += 0.008 * bump(x * x * 8 + ((y + 0.82) * 6) ** 2, 1) * front
    }
    // Ears.
    const ear = bump(((Math.abs(x) - 1) * 6) ** 2 + ((y + 0.02) * 4) ** 2 + ((z + 0.05) * 5) ** 2, 1)
    px += Math.sign(x) * 0.0035 * ear
    p.setXYZ(i, px + CENTER.x, py + CENTER.y, pz + CENTER.z)
  }
  geo.computeVertexNormals()
  return geo
}
