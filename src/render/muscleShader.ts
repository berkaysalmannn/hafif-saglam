import * as THREE from 'three'

/**
 * Muscle look, added to MeshPhysicalMaterial:
 * - inflate: pushes the surface out along its normals for a fuller, trained silhouette;
 * - fibres: fine streaks running along the muscle's long axis, bump-mapped from
 *   anisotropic noise. They fade out when too small on screen, so the body stays
 *   clean from afar and shows texture when you zoom in.
 */
export interface MuscleLook {
  inflate: number
  /** Long axis of the muscle in object space (fibre direction). */
  axis: THREE.Vector3
  /** Bump strength; 0 disables fibres. */
  fibre: number
  /** Brightness kept at the muscle's edge (lower = stronger outline). */
  edge?: number
}

const NOISE = /* glsl */ `
uniform float uFibre;
uniform vec3 uAxisA;
uniform vec3 uAxisB;
uniform vec3 uAxisC;
varying vec3 vKasPos;
float kasHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float kasNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(kasHash(i), kasHash(i + vec3(1, 0, 0)), f.x), mix(kasHash(i + vec3(0, 1, 0)), kasHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(kasHash(i + vec3(0, 0, 1)), kasHash(i + vec3(1, 0, 1)), f.x), mix(kasHash(i + vec3(0, 1, 1)), kasHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
vec3 kasPerturb(vec3 surfPos, vec3 surfNorm, vec2 dHdxy, float faceDir) {
  vec3 sx = normalize(dFdx(surfPos));
  vec3 sy = normalize(dFdy(surfPos));
  vec3 r1 = cross(sy, surfNorm);
  vec3 r2 = cross(surfNorm, sx);
  float det = dot(sx, r1) * faceDir;
  vec3 grad = sign(det) * (dHdxy.x * r1 + dHdxy.y * r2);
  return normalize(abs(det) * surfNorm - grad);
}
`

/**
 * Shared switch for the map renderer: when on, every material writes its flat
 * `userData.flatColor` instead of shading (used for masks and muscle-id maps).
 */
export const FLAT_MODE = { value: 0 }

export function applyMuscleLook(mat: THREE.MeshPhysicalMaterial, look: MuscleLook, worldScale: number) {
  const flatColor = (mat.userData.flatColor ??= { value: new THREE.Vector3() }) as { value: THREE.Vector3 }
  const a = look.axis.clone().normalize()
  const helper = Math.abs(a.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)
  const b = new THREE.Vector3().crossVectors(a, helper).normalize()
  const c = new THREE.Vector3().crossVectors(a, b).normalize()
  // Frequencies in world metres: ~2.5 mm across fibres, ~5 cm along them.
  const across = 420 * worldScale
  const along = 22 * worldScale

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uInflate = { value: look.inflate / worldScale }
    shader.uniforms.uFibre = { value: look.fibre }
    shader.uniforms.uAxisA = { value: a.multiplyScalar(along) }
    shader.uniforms.uAxisB = { value: b.multiplyScalar(across) }
    shader.uniforms.uAxisC = { value: c.multiplyScalar(across) }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uInflate;\nvarying vec3 vKasPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(objectNormal) * uInflate;\nvKasPos = vec3(abs(position.x), position.y, position.z);')
    // Darken each muscle toward its own silhouette so neighbouring muscles read as separate shapes.
    shader.uniforms.uEdge = { value: look.edge ?? 0.42 }
    shader.uniforms.uFlatMode = FLAT_MODE
    shader.uniforms.uFlatColor = flatColor
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uEdge;\nuniform float uFlatMode;\nuniform vec3 uFlatColor;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\nif (uFlatMode > 0.5) gl_FragColor = vec4(uFlatColor, 1.0);')
      .replace(
        '#include <opaque_fragment>',
        `{
          float ndv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
          outgoingLight *= mix(uEdge, 1.0, smoothstep(0.04, 0.55, ndv));
        }
        #include <opaque_fragment>`,
      )
    if (look.fibre > 0) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${NOISE}`)
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          {
            vec3 q = vec3(dot(vKasPos, uAxisA), dot(vKasPos, uAxisB), dot(vKasPos, uAxisC));
            float h = kasNoise(q) * 0.7 + kasNoise(q * 2.03 + 7.1) * 0.3;
            float w = length(fwidth(q.yz));
            float fade = 1.0 - smoothstep(0.5, 1.4, w);
            if (fade > 0.0) {
              normal = kasPerturb(-vViewPosition, normal, vec2(dFdx(h), dFdy(h)) * uFibre * fade, faceDirection);
            }
          }`,
        )
    } else {
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vKasPos;')
    }
  }
  mat.customProgramCacheKey = () => `kas2-${look.fibre > 0 ? 'f' : 'n'}`
}

/**
 * Principal axis of a mesh's vertices (power iteration on the covariance).
 * Left and right muscles share one mesh, so only the +x half is used; the
 * shader mirrors x, giving both sides correctly oriented fibres.
 */
export function principalAxis(geo: THREE.BufferGeometry): THREE.Vector3 {
  const pos = geo.getAttribute('position')
  const n = pos.count
  const step = Math.max(1, Math.floor(n / 2000))
  const mean = new THREE.Vector3()
  let k = 0
  const half = (i: number) => pos.getX(i) > 0.01
  let halfCount = 0
  for (let i = 0; i < n; i += step) if (half(i)) halfCount++
  const use = halfCount > 30 ? half : () => true
  for (let i = 0; i < n; i += step) {
    if (!use(i)) continue
    mean.add(new THREE.Vector3(Math.abs(pos.getX(i)), pos.getY(i), pos.getZ(i)))
    k++
  }
  mean.divideScalar(Math.max(1, k))
  const cov = [0, 0, 0, 0, 0, 0] // xx xy xz yy yz zz
  for (let i = 0; i < n; i += step) {
    if (!use(i)) continue
    const x = Math.abs(pos.getX(i)) - mean.x
    const y = pos.getY(i) - mean.y
    const z = pos.getZ(i) - mean.z
    cov[0] += x * x
    cov[1] += x * y
    cov[2] += x * z
    cov[3] += y * y
    cov[4] += y * z
    cov[5] += z * z
  }
  let v = new THREE.Vector3(0.3, 1, 0.2).normalize()
  for (let it = 0; it < 24; it++) {
    v = new THREE.Vector3(
      cov[0] * v.x + cov[1] * v.y + cov[2] * v.z,
      cov[1] * v.x + cov[3] * v.y + cov[4] * v.z,
      cov[2] * v.x + cov[4] * v.y + cov[5] * v.z,
    )
    const len = v.length()
    if (len < 1e-12) return new THREE.Vector3(0, 1, 0)
    v.divideScalar(len)
  }
  return v
}
