import * as THREE from 'three'

/**
 * Anatomical illustration shader added to MeshPhysicalMaterial:
 * - inflate: pushes the surface out along its normals for a sculpted silhouette;
 * - fibres: fine, dense anatomical striations (parallel & radiating) rendered as subtle
 *   thin darker lines mostly visible in the mid-tones, plus delicate bump relief;
 * - edge: smooth curvature shading toward each muscle's silhouette for soft dark grooves;
 * - accents: white retinaculum bands at wrists and ankles ONLY, plus soft dark tendinous
 *   grooves on the rectus abdominis (no white blocks on shoulders, abs, knees or back);
 * - head: plain bald 3D sculpture shaded identically to the body (no face texture);
 * - RENDER_MODE: 0 = shaded illustration, 1 = flat colour (masks/ids/kinds), 2 = view normal + depth.
 */
export interface MuscleLook {
  inflate: number
  /** Long axis of the muscle in mirrored world space (+|x|, y, z). */
  axis: THREE.Vector3
  /** Optional insertion point in mirrored world space for radiating/fan-shaped fibres. */
  fanOrigin?: THREE.Vector3
  /** Average direction from fanOrigin to muscle centre (for branch-free fan coordinates). */
  fanRef?: THREE.Vector3
  /** Angular fibre frequency for fan-shaped muscles (default ~82). */
  fanFreq?: number
  /** Normal bump strength; 0 disables fibres. */
  fibre: number
  /** Mid-tone thin dark striation strength (0..0.45). */
  fibreInk?: number
  /** Brightness kept at the muscle's silhouette edge (lower = softer deeper groove). */
  edge?: number
  /** Whether this material is the sculpted bald head. */
  isHead?: boolean
  /** Enables dark anatomical tendinous grooves on rectus abdominis. */
  isAbs?: boolean
  /** Enables crisp white bands at wrists and ankles. */
  bodyAccents?: boolean
  /** Stretched world Y for upper & lower ankle bands. */
  ankleY?: [number, number]
}

const NOISE_GLSL = /* glsl */ `
uniform float uFibre;
uniform float uFibreInk;
uniform float uUseFan;
uniform vec3 uAxisA;
uniform vec3 uAxisB;
uniform vec3 uAxisC;
uniform vec3 uFanOrigin;
uniform vec3 uFanB;
uniform vec3 uFanC;
uniform float uFanFreq;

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

vec3 kasFibreCoords(vec3 wp) {
  if (uUseFan > 0.5) {
    vec3 d = wp - uFanOrigin;
    float dist = max(length(d), 0.001);
    vec3 u = d / dist;
    return vec3(dist * 11.0, dot(u, uFanB) * uFanFreq, dot(u, uFanC) * (uFanFreq * 0.16));
  }
  return vec3(dot(wp, uAxisA), dot(wp, uAxisB), dot(wp, uAxisC));
}

/**
 * Fine, dense anatomical striation signal (0 = thin dark fibre groove, 1 = smooth muscle strand).
 * Driven along the lateral axis (q.y) so curved bellies stay ring-free.
 */
float kasFibreSignal(vec3 q) {
  float warp = (kasNoise(vec3(q.x * 0.45, q.y * 0.18, q.z * 0.18)) - 0.5) * 1.65;
  float phase = q.y * 1.55 * 3.14159 + warp;
  // Thin, crisp dark valleys between dense bright fascicle strands.
  float primary = pow(0.5 + 0.5 * sin(phase), 0.55);
  float fine = pow(0.5 + 0.5 * sin(phase * 2.18 + 1.2 + warp * 0.5), 0.65);
  float organic = kasNoise(vec3(q.x * 0.9, q.y * 0.85, q.z * 0.25) + 5.3);
  return clamp(primary * 0.56 + fine * 0.30 + organic * 0.14, 0.0, 1.0);
}

vec3 kasPerturb(vec3 surfPos, vec3 surfNorm, vec2 dHdxy, float faceDir) {
  vec3 sx = dFdx(surfPos);
  vec3 sy = dFdy(surfPos);
  float lx = length(sx);
  float ly = length(sy);
  if (lx < 1e-6 || ly < 1e-6) return surfNorm;
  sx /= lx;
  sy /= ly;
  vec3 r1 = cross(sy, surfNorm);
  vec3 r2 = cross(surfNorm, sx);
  float det = dot(sx, r1) * faceDir;
  vec3 grad = sign(det) * (dHdxy.x * r1 + dHdxy.y * r2);
  return normalize(abs(det) * surfNorm - grad);
}
`

const ANATOMY_BANDS_GLSL = /* glsl */ `
uniform float uIsAbs;
uniform float uBodyAccents;
uniform vec2 uAnkleY;

/**
 * Returns vec3(whiteBand, bandEdgeInk, absDarkGroove):
 * - White bands ONLY at the wrists and ankles (matching reference retinaculum straps).
 * - Dark anatomical grooves for the rectus abdominis linea alba & tendinous intersections
 *   (no white blocks on shoulders, abs, knees or back).
 */
vec3 kasAnatomyAccents(vec3 wp) {
  if (uBodyAccents < 0.5) return vec3(0.0);
  float white = 0.0;
  float edgeInk = 0.0;
  float absGroove = 0.0;

  // 1. Wrist retinaculum band (crisp white cuff right at the wrist joint with clean seam borders).
  if (wp.x > 0.22 && wp.y > 0.83 && wp.y < 0.93) {
    float wy = wp.y - (0.882 - (wp.x - 0.28) * 0.25);
    float band = 1.0 - smoothstep(0.0075, 0.0105, abs(wy));
    float border = smoothstep(0.0065, 0.0098, abs(wy)) * (1.0 - smoothstep(0.0098, 0.0145, abs(wy)));
    white = max(white, band * 0.96);
    edgeInk = max(edgeInk, border * 0.78);
  }

  // 2. Ankle retinaculum bands (crisp white upper cuff + lower oblique instep strap, front & sides only).
  float ayTop = uAnkleY.x;
  float ayBot = uAnkleY.y;
  if (wp.x > 0.04 && wp.x < 0.145 && wp.y > ayBot - 0.05 && wp.y < ayTop + 0.05 && wp.z > -0.01) {
    float frontMask = smoothstep(-0.008, 0.024, wp.z);
    float dy1 = wp.y - ayTop;
    float band1 = (1.0 - smoothstep(0.0072, 0.0105, abs(dy1))) * frontMask;
    float border1 = smoothstep(0.006, 0.0095, abs(dy1)) * (1.0 - smoothstep(0.0095, 0.0145, abs(dy1))) * frontMask;

    float dy2 = wp.y - (ayBot - (wp.x - 0.088) * 0.30);
    float instepMask = smoothstep(0.0, 0.032, wp.z);
    float band2 = (1.0 - smoothstep(0.0068, 0.010, abs(dy2))) * instepMask;
    float border2 = smoothstep(0.0058, 0.0092, abs(dy2)) * (1.0 - smoothstep(0.0092, 0.014, abs(dy2))) * instepMask;

    white = max(white, max(band1, band2) * 0.96);
    edgeInk = max(edgeInk, max(border1, border2) * 0.76);
  }

  // 3. Rectus abdominis: rich soft dark tendinous grooves (linea alba + 3 arched intersections).
  if (uIsAbs > 0.5 && wp.z > 0.08) {
    float albaW = mix(0.0045, 0.0075, smoothstep(0.95, 1.22, wp.y));
    float alba = (1.0 - smoothstep(albaW * 0.35, albaW * 1.9, wp.x)) * smoothstep(0.88, 0.95, wp.y) * (1.0 - smoothstep(1.22, 1.26, wp.y));
    float xFrac = clamp(wp.x / 0.068, 0.0, 1.0);
    float edgeFade = 1.0 - smoothstep(0.55, 1.0, xFrac);
    float halfH = mix(0.0085, 0.0045, xFrac);
    float arch = 0.007 * sin(xFrac * 3.14159);
    float t1 = 1.0 - smoothstep(halfH * 0.30, halfH * 1.65, abs(wp.y - (1.192 - wp.x * 0.08 + arch)));
    float t2 = 1.0 - smoothstep(halfH * 0.30, halfH * 1.65, abs(wp.y - (1.112 - wp.x * 0.06 + arch * 0.85)));
    float t3 = 1.0 - smoothstep(halfH * 0.30, halfH * 1.65, abs(wp.y - (1.032 - wp.x * 0.04 + arch * 0.7)));
    float inter = max(t1, max(t2, t3)) * edgeFade;
    absGroove = clamp(max(alba * 0.74, inter * 0.66), 0.0, 0.78);
  }

  return vec3(clamp(white, 0.0, 1.0), clamp(edgeInk, 0.0, 1.0), absGroove);
}

/** Pale fascia as a soft field: 0.5 on its outline, 1 at its centre line. */
float kasStrap(float d, float halfW) { return 1.0 - smoothstep(0.0, 2.0 * halfW, abs(d)); }
float kasFascia(vec3 wp) {
  float f = 0.0;
  if (uBodyAccents < 0.5) return f;
  if (wp.x > 0.22 && wp.y > 0.82 && wp.y < 0.94) f = kasStrap(wp.y - (0.882 - (wp.x - 0.28) * 0.25), 0.009);
  if (wp.x > 0.02 && wp.x < 0.16 && wp.y < uAnkleY.x + 0.05) {
    f = max(f, kasStrap(wp.y - uAnkleY.x, 0.0075));
    f = max(f, kasStrap(wp.y - (uAnkleY.x - 0.024), 0.006));
    if (wp.z > 0.0) f = max(f, kasStrap(wp.y - (uAnkleY.y - (wp.x - 0.088) * 0.5), 0.0065) * smoothstep(0.0, 0.02, wp.z));
  }
  if (uIsAbs > 0.5) {
    float alba = kasStrap(wp.x, mix(0.0014, 0.0058, smoothstep(0.985, 1.03, wp.y)));
    float sag = wp.x * 0.16;
    float i1 = kasStrap(wp.y - (1.192 - sag), 0.0052);
    float i2 = kasStrap(wp.y - (1.112 - sag * 0.7), 0.0052);
    float i3 = kasStrap(wp.y - (1.032 - sag * 0.3), 0.0056);
    f = max(f, max(alba, max(i1, max(i2, i3))));
  }
  return f;
}
`

/**
 * Shared render-pass switch for renderMaps.ts:
 *   0 = shaded anatomical illustration
 *   1 = flat colour (masks, muscle IDs, tissue kind)
 *   2 = view-space normal (RG) + linear depth (B) for subtle form-crease shading
 *   3 = detail for the painter: fibre streaks (R, B) and fascia field (G); on the head, its paint
 */
export const RENDER_MODE = { value: 0 }
export const FLAT_MODE = RENDER_MODE

export function applyMuscleLook(mat: THREE.MeshPhysicalMaterial, look: MuscleLook, worldScale: number) {
  const flatColor = (mat.userData.flatColor ??= { value: new THREE.Vector3() }) as { value: THREE.Vector3 }
  const a = look.axis.clone().normalize()
  // Orient axisB in the XY plane perpendicular to `a` so limb/torso fibres never form bullseye rings.
  const zHelper = Math.abs(a.z) < 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0)
  const b = new THREE.Vector3().crossVectors(a, zHelper).normalize()
  const c = new THREE.Vector3().crossVectors(a, b).normalize()

  // Fine, dense parallel striations (~2.9 mm across fibres, ~6 cm along them).
  const across = 340
  const along = 16

  const useFan = Boolean(look.fanOrigin && look.fanRef)
  const fanOrigin = (look.fanOrigin ?? new THREE.Vector3()).clone()
  const fanRef = (look.fanRef ?? new THREE.Vector3(-1, 0, 0)).clone().normalize()
  const fanZ = Math.abs(fanRef.z) < 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)
  const fanB = new THREE.Vector3().crossVectors(fanRef, fanZ).normalize()
  const fanC = new THREE.Vector3().crossVectors(fanRef, fanB).normalize()
  const isHead = Boolean(look.isHead)
  const [ayTop, ayBot] = look.ankleY ?? [0.026, -0.020]

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uInflate = { value: look.inflate / worldScale }
    shader.uniforms.uFibre = { value: look.fibre }
    shader.uniforms.uFibreInk = { value: look.fibreInk ?? (look.fibre > 0 ? 0.34 : 0) }
    shader.uniforms.uUseFan = { value: useFan ? 1 : 0 }
    shader.uniforms.uAxisA = { value: a.clone().multiplyScalar(along) }
    shader.uniforms.uAxisB = { value: b.clone().multiplyScalar(across) }
    shader.uniforms.uAxisC = { value: c.clone().multiplyScalar(across * 0.18) }
    shader.uniforms.uFanOrigin = { value: fanOrigin }
    shader.uniforms.uFanB = { value: fanB }
    shader.uniforms.uFanC = { value: fanC }
    shader.uniforms.uFanFreq = { value: look.fanFreq ?? 82 }
    shader.uniforms.uEdge = { value: look.edge ?? 0.16 }
    shader.uniforms.uIsAbs = { value: look.isAbs ? 1 : 0 }
    shader.uniforms.uBodyAccents = { value: look.bodyAccents ? 1 : 0 }
    shader.uniforms.uAnkleY = { value: new THREE.Vector2(ayTop, ayBot) }
    shader.uniforms.uRenderMode = RENDER_MODE
    shader.uniforms.uFlatColor = flatColor

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uInflate;
        ${isHead ? 'attribute vec3 kasPaint;' : ''}
        varying vec3 vKasWorld;
        varying float vKasViewZ;
        ${isHead ? 'varying vec3 vKasPaint;' : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        ${isHead ? 'vKasPaint = kasPaint;' : ''}
        transformed += normalize(objectNormal) * uInflate;
        vec4 kasWp = modelMatrix * vec4(transformed, 1.0);
        vKasWorld = vec3(abs(kasWp.x), kasWp.y, kasWp.z);`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vKasViewZ = -mvPosition.z;`,
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uEdge;
        uniform float uRenderMode;
        uniform vec3 uFlatColor;
        varying vec3 vKasWorld;
        varying float vKasViewZ;
        ${isHead ? 'varying vec3 vKasPaint;' : ''}
        ${look.fibre > 0 ? NOISE_GLSL : ''}
        ${ANATOMY_BANDS_GLSL}`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        if (uRenderMode > 2.5) {
          ${
            isHead
              ? 'gl_FragColor = vec4(vKasPaint, 1.0);'
              : look.fibre > 0
                ? `vec3 kq = kasFibreCoords(vKasWorld);
          gl_FragColor = vec4(
            kasNoise(vec3(kq.x * 0.55, kq.y * 0.5, kq.z * 0.5)),
            kasFascia(vKasWorld),
            kasNoise(vec3(kq.x * 0.8 + 31.0, kq.y * 1.15, kq.z * 1.0)),
            1.0);`
                : 'gl_FragColor = vec4(0.5, kasFascia(vKasWorld), 0.5, 1.0);'
          }
        } else if (uRenderMode > 1.5) {
          vec3 vn = normalize(normal) * 0.5 + 0.5;
          float dz = clamp((vKasViewZ - 4.4) / 1.2, 0.0, 1.0);
          gl_FragColor = vec4(vn.x, vn.y, dz, 1.0);
        } else if (uRenderMode > 0.5) {
          gl_FragColor = vec4(uFlatColor, 1.0);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 kasAcc = ${isHead ? 'vec3(0.0)' : 'kasAnatomyAccents(vKasWorld)'};
        if (kasAcc.x > 0.01) {
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.98, 0.99, 1.0), kasAcc.x);
        }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{
          float ndv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
          float edgeKeep = mix(uEdge, 0.68, kasAcc.x);
          outgoingLight *= mix(edgeKeep, 1.0, smoothstep(0.03, 0.68, ndv));
          ${
            look.fibre > 0
              ? `
          {
            vec3 q = kasFibreCoords(vKasWorld);
            float h = kasFibreSignal(q);
            float w = length(fwidth(q.yz));
            float fade = (1.0 - smoothstep(1.2, 3.0, w)) * (1.0 - kasAcc.x * 0.95);
            // Fine, dense thin darker striation lines, clearest in mid-tones, softer in bright peaks.
            float litLum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
            float midMask = smoothstep(0.02, 0.14, litLum) * (1.0 - 0.34 * smoothstep(0.80, 1.35, litLum));
            float thinLine = smoothstep(0.02, 0.38, h);
            float fineDark = mix(1.0 - uFibreInk, 1.07, thinLine);
            outgoingLight *= mix(1.0, fineDark, fade * midMask);
          }`
              : ''
          }
          if (kasAcc.z > 0.005) {
            outgoingLight *= 1.0 - kasAcc.z;
          }
          if (kasAcc.x > 0.01) {
            // Keep wrist/ankle white bands crisp and luminous against shaded forearms/ankles.
            float bandShade = 0.52 + 0.48 * smoothstep(0.06, 0.65, ndv);
            outgoingLight = mix(outgoingLight, vec3(0.96 * bandShade), kasAcc.x * 0.72);
          }
          if (kasAcc.y > 0.01) {
            outgoingLight *= 1.0 - kasAcc.y * 0.80;
          }
        }
        #include <opaque_fragment>`,
      )

    if (look.fibre > 0) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 q = kasFibreCoords(vKasWorld);
          float h = kasFibreSignal(q);
          float w = length(fwidth(q.yz));
          float fade = (1.0 - smoothstep(1.1, 2.8, w)) * (1.0 - kasAcc.x * 0.95);
          if (fade > 0.0) {
            normal = kasPerturb(-vViewPosition, normal, vec2(dFdx(h), dFdy(h)) * uFibre * fade, faceDirection);
          }
        }`,
      )
    }
  }
  mat.customProgramCacheKey = () => `kas6-${look.fibre > 0 ? 'f' : 'n'}-${isHead ? 'h' : 'b'}`
}

/**
 * Principal axis of a mesh's vertices in mirrored world space (power iteration on covariance).
 * Used as fallback for muscles without an explicit anatomical direction or fan origin.
 */
export function principalAxis(geo: THREE.BufferGeometry, worldMatrix?: THREE.Matrix4): THREE.Vector3 {
  const pos = geo.getAttribute('position')
  const n = pos.count
  const step = Math.max(1, Math.floor(n / 2000))
  const mean = new THREE.Vector3()
  const tmp = new THREE.Vector3()
  let k = 0
  const half = (i: number) => pos.getX(i) > 0.01
  let halfCount = 0
  for (let i = 0; i < n; i += step) if (half(i)) halfCount++
  const use = halfCount > 30 ? half : () => true
  for (let i = 0; i < n; i += step) {
    if (!use(i)) continue
    tmp.fromBufferAttribute(pos, i)
    if (worldMatrix) tmp.applyMatrix4(worldMatrix)
    mean.add(new THREE.Vector3(Math.abs(tmp.x), tmp.y, tmp.z))
    k++
  }
  mean.divideScalar(Math.max(1, k))
  const cov = [0, 0, 0, 0, 0, 0]
  for (let i = 0; i < n; i += step) {
    if (!use(i)) continue
    tmp.fromBufferAttribute(pos, i)
    if (worldMatrix) tmp.applyMatrix4(worldMatrix)
    const x = Math.abs(tmp.x) - mean.x
    const y = tmp.y - mean.y
    const z = tmp.z - mean.z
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
