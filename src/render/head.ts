import * as THREE from 'three'

/** Tilted clip plane that removes the raw skull/jaw while keeping neck and upper traps intact. */
export const HEAD_CUT_Y = 1.53
export function headClipPlane(): THREE.Plane {
  const normal = new THREE.Vector3(0, -1, -0.26).normalize()
  const point = new THREE.Vector3(0, 1.514, 0.05)
  return new THREE.Plane().setFromNormalAndCoplanarPoint(normal, point)
}

/** Clips the top 1.5 cm of upper_traps that otherwise pokes jaggedly through the back of the skull. */
export function napeClipPlane(): THREE.Plane {
  return new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.552)
}

const CENTER = new THREE.Vector3(0, 1.609, 0.046)
const R = new THREE.Vector3(0.0725, 0.1065, 0.106)

const gauss = (d2: number, w: number) => Math.exp(-d2 / (w * w))
const smooth = THREE.MathUtils.smoothstep

/**
 * Realistic, sculpted bald anatomical head (classical athletic écorché / statue style):
 * - Classical human proportions (eyes at midline, strong brow, broader calm mouth & jaw)
 * - Clean cranial dome with flat athletic temples and full rounded occiput
 * - Sleek, close-set human ears (rounded upper helix, recessed concha, tapered lobe)
 * - Smooth occipital-nuchal collar joining posterior neck/traps with zero gap
 *
 * Stores `aHeadUnit` (unit sphere coordinates before displacement) so the fragment
 * shader renders razor-sharp, anti-aliased facial & cranial ink at full pixel precision.
 */
export function sculptHead(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 200, 160)
  const p = geo.getAttribute('position')
  const units = new Float32Array(p.count * 3)
  const v = new THREE.Vector3()

  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i) // unit sphere: +x right, +y up, +z front
    const { x, y, z } = v
    units[i * 3] = x
    units[i * 3 + 1] = y
    units[i * 3 + 2] = z

    const ax = Math.abs(x)
    const front = smooth(z, -0.05, 0.35)
    const back = smooth(-z, -0.05, 0.42)

    // --- 1. Cranial & facial base proportions ---
    let sx = 1.0
    const sy = 1.0
    let sz = 1.0

    // Rounded parietal dome slightly wider above the temples.
    const parietal = gauss((y - 0.38) ** 2 * 2.5 + (z + 0.10) ** 2 * 1.6, 0.72)
    sx *= 1 + 0.04 * parietal

    // Athletic temporal planes on upper sides of forehead.
    const temple = gauss((ax - 0.84) ** 2 * 6.0 + (y - 0.22) ** 2 * 4.8 + (z - 0.22) ** 2 * 3.8, 0.56)
    sx *= 1 - 0.09 * temple

    // Lower face: sculpted masculine jawline with defined jaw corner and strong chin.
    if (y < 0.02) {
      const t = smooth(-y, 0.02, 0.96)
      const jawAngle = gauss((y + 0.48) ** 2 * 6.2 + (z - 0.08) ** 2 * 3.5, 0.42)
      sx *= 1 - 0.39 * t + 0.085 * jawAngle
      if (z > 0) {
        sz *= 1 - 0.05 * t
      } else {
        const napeT = smooth(-y, 0.22, 0.96)
        sz *= 1 - 0.19 * napeT
      }
    }

    // Full rounded occiput at the rear of the skull.
    const occiput = gauss((y - 0.08) ** 2 * 2.5 + (z + 0.84) ** 2 * 1.8, 0.68)
    sz *= 1 + 0.085 * occiput

    let px = x * R.x * sx
    let py = y * R.y * sy
    let pz = z * R.z * sz

    // Smooth occipital-nuchal transition downward into the back of the neck (eliminates gap).
    if (y < -0.48 && z < 0.12) {
      const collar = smooth(-y, 0.48, 0.96) * smooth(0.12 - z, 0, 0.42)
      py -= 0.015 * collar
      pz -= 0.014 * collar * smooth(-z, 0.0, 0.55)
    }

    // --- 2. Sculpted facial anatomy (front, true human proportions: eyes near midline) ---
    if (z > -0.1) {
      // Prominent supraorbital brow ridge + glabella.
      const browY = y - 0.14 + 0.05 * ax * ax
      const brow = gauss(browY * browY * 44 + ax * ax * 2.2, 0.52) * front
      const glabella = gauss(ax * ax * 46 + (y - 0.10) ** 2 * 40, 0.44) * front
      pz += 0.011 * brow - 0.004 * glabella

      // Recessed orbital eye sockets (centered near y = 0.005, x = ±0.35).
      const eyeX = ax - 0.35
      const eyeY = y - 0.005
      const socket = gauss(eyeX * eyeX * 22 + eyeY * eyeY * 34, 0.50) * front
      pz -= 0.0145 * socket

      // Eyeball & sculpted eyelids.
      const globe = gauss(eyeX * eyeX * 56 + (eyeY + 0.004) ** 2 * 95, 0.36) * front
      const upperLid = gauss(eyeX * eyeX * 42 + (eyeY - 0.036 + 0.15 * eyeX * eyeX) ** 2 * 320, 0.28) * front
      const lowerLid = gauss(eyeX * eyeX * 48 + (eyeY + 0.042 - 0.10 * eyeX * eyeX) ** 2 * 360, 0.28) * front
      pz += 0.0074 * globe + 0.005 * upperLid + 0.003 * lowerLid

      // Sculpted masculine nose: strong bridge, dorsum, tip, alar wings, nostrils.
      const noseLen = smooth(y, -0.35, -0.20) * (1 - smooth(y, 0.05, 0.16))
      const bridgeW = 0.10 + 0.055 * smooth(-y, -0.02, 0.28)
      const bridge = gauss((ax / bridgeW) ** 2, 1.0) * noseLen * front
      const noseTip = gauss(ax * ax * 64 + (y + 0.255) ** 2 * 72, 0.36) * front
      const alae = gauss((ax - 0.14) ** 2 * 85 + (y + 0.278) ** 2 * 110, 0.32) * front
      const nostril = gauss((ax - 0.095) ** 2 * 220 + (y + 0.312) ** 2 * 260, 0.24) * front
      pz += 0.0185 * bridge + 0.0165 * noseTip + 0.0078 * alae - 0.0055 * nostril
      py -= 0.0034 * noseTip

      // Prominent zygomatic cheekbones & sculpted buccal cheek hollows.
      const zygoma = gauss((ax - 0.56) ** 2 * 14 + (y + 0.12) ** 2 * 18 + (z - 0.48) ** 2 * 4, 0.52) * front
      const hollow = gauss((ax - 0.48) ** 2 * 14 + (y + 0.40) ** 2 * 14, 0.50) * front
      px += Math.sign(x) * 0.0058 * zygoma - Math.sign(x) * 0.0048 * hollow
      pz += 0.0055 * zygoma - 0.005 * hollow

      // Philtrum, broader masculine mouth, lips, mentolabial crease, strong chin.
      const philtrum = gauss(ax * ax * 165 + (y + 0.39) ** 2 * 85, 0.32) * front
      pz -= 0.0024 * philtrum

      const mouthMask = gauss(ax * ax * 10.5, 0.74) * front
      const bow = 0.015 * Math.cos(Math.min(1, ax / 0.22) * Math.PI)
      const upperLip = gauss((y + 0.488 - bow) ** 2 * 280, 0.34) * mouthMask
      const mouthLine = gauss((y + 0.526) ** 2 * 900, 0.25) * gauss(ax * ax * 11.5, 0.70) * front
      const lowerLip = gauss((y + 0.568) ** 2 * 235, 0.36) * gauss(ax * ax * 14, 0.70) * front
      const mentoLabial = gauss((y + 0.655) ** 2 * 140 + ax * ax * 12, 0.38) * front
      const chin = gauss(ax * ax * 12 + (y + 0.79) ** 2 * 20, 0.50) * front
      pz += 0.0076 * upperLip - 0.005 * mouthLine + 0.007 * lowerLip - 0.0046 * mentoLabial + 0.0135 * chin

      // Subtle mandibular corner ridge.
      const jawRidge = gauss((ax - 0.60) ** 2 * 20 + (y + 0.49) ** 2 * 16 + (z - 0.14) ** 2 * 8, 0.45)
      px += Math.sign(x) * 0.0042 * jawRidge
    }

    // --- 3. Sleek, close-set human ears (aligned between brow-line and nose-base) ---
    const earSide = smooth(ax, 0.89, 0.975)
    const earU = (y + 0.12) / 0.18
    const earZCenter = -0.075 - 0.035 * earU
    const earZWidth = 0.105 * (0.76 + 0.24 * smooth(earU, -0.8, 0.5))
    const earV = (z - earZCenter) / earZWidth
    const earR2 = earU * earU + earV * earV
    const earBody = Math.max(0, 1 - smooth(earR2, 0.40, 1.02)) * earSide
    const earProfile = 0.68 + 0.32 * Math.cos(Math.max(-1, Math.min(1, earU)) * Math.PI * 0.5)
    const earConcha = Math.max(0, 1 - smooth((earU + 0.05) ** 2 / 0.35 + (earV - 0.18) ** 2 / 0.40, 0.32, 0.95)) * earSide
    const earHelix = Math.max(0, earBody - earConcha * 0.85)
    px += Math.sign(x) * (0.0068 * earHelix * earProfile + 0.0014 * earConcha)
    pz -= 0.0028 * earHelix

    // --- 4. Occipital/nuchal subtle geometry (back) ---
    if (z < 0.08) {
      const nuchalY = y + 0.38 - 0.10 * Math.cos(Math.min(1, ax / 0.55) * Math.PI)
      const nuchalRidge = gauss(nuchalY * nuchalY * 160, 0.30) * smooth(0.60 - ax, 0, 0.22) * back
      const occipGroove = gauss(ax * ax * 200 + (y + 0.52) ** 2 * 16, 0.36) * back
      pz -= 0.0025 * nuchalRidge
      pz += 0.0032 * occipGroove
    }

    p.setXYZ(i, px + CENTER.x, py + CENTER.y, pz + CENTER.z)
  }

  geo.setAttribute('aHeadUnit', new THREE.BufferAttribute(units, 3))
  geo.computeVertexNormals()
  return geo
}
