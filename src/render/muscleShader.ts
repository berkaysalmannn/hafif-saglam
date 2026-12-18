import * as THREE from 'three'

/**
 * Anatomical illustration shader added to MeshPhysicalMaterial:
 * - inflate: pushes the surface out along its normals for a fuller, athletic silhouette;
 * - fibres: crisp screen-plane-aligned periodic muscle striations (parallel & radiating)
 *   applied to both diffuse albedo ink AND normal bump, with zero depth-contour rings;
 * - fascia/tendon accents: world-space white tendon/bone landmarks (clavicles, wrists, ankles,
 *   linea alba & organic abs intersections, knees, spine, scapular spine, lumbar fascia)
 *   applied in diffuse albedo so they receive full PBR lighting and N8AO occlusion;
 * - headIllustrate: razor-sharp per-fragment sculpted face & cranium shading/ink from `aHeadUnit`;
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
  /** Angular fibre frequency for fan-shaped muscles (default ~50). */
  fanFreq?: number
  /** Normal bump strength; 0 disables fibres. */
  fibre: number
  /** Albedo ink striation contrast (0..0.75). */
  fibreInk?: number
  /** Brightness kept at the muscle's silhouette edge (lower = deeper crevice). */
  edge?: number
  /** Whether this material is the sculpted head with `aHeadUnit` attribute. */
  isHead?: boolean
  /** Enables abs linea alba / tendinous intersections on rectus abdominis. */
  isAbs?: boolean
  /** Enables wrist/ankle retinaculum & anatomical white fascia highlights on body meshes. */
  bodyAccents?: boolean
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
    return vec3(dist * 10.0, dot(u, uFanB) * uFanFreq, dot(u, uFanC) * (uFanFreq * 0.18));
  }
  return vec3(dot(wp, uAxisA), dot(wp, uAxisB), dot(wp, uAxisC));
}

/**
 * Crisp anatomical muscle-fibre signal driven strictly along the lateral axis (q.y)
 * so curved limb & torso bellies show clean straight/fanning fascicles with zero wood-grain rings.
 */
float kasFibreSignal(vec3 q) {
  float warp = (kasNoise(vec3(q.x * 0.42, q.y * 0.22, q.z * 0.18)) - 0.5) * 1.85;
  float phase = q.y * 1.45 * 3.14159 + warp;
  float primary = pow(0.5 + 0.5 * sin(phase), 0.72);
  float fine = pow(0.5 + 0.5 * sin(phase * 2.12 + 1.35 + warp * 0.55), 0.82);
  float organic = kasNoise(vec3(q.x * 0.85, q.y * 0.85, q.z * 0.25) + 5.3);
  return clamp(primary * 0.56 + fine * 0.28 + organic * 0.16, 0.0, 1.0);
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

/**
 * Computes anatomical white tendon/fascia albedo weight (x: 0..1) and dark border ink (y: 0..1)
 * in mirrored world space (+|x|, y, z). Applied in diffuse colour so PBR lighting and N8AO
 * sculpt every band organically.
 */
vec2 kasTendonAccents(vec3 wp, vec3 wNorm) {
  if (uBodyAccents < 0.5) return vec2(0.0);
  float white = 0.0;
  float ink = 0.0;

  // 1. Front clavicles (collarbones framing the top of the chest).
  if (wp.z > 0.025 && wp.y > 1.39 && wp.y < 1.46 && wp.x > 0.02 && wp.x < 0.195) {
    float cy = wp.y - (1.414 + (wp.x - 0.02) * 0.145 - pow(max(0.0, wp.x - 0.12), 2.0) * 1.4);
    float clav = (1.0 - smoothstep(0.0045, 0.0095, abs(cy))) * smoothstep(0.02, 0.045, wp.x) * (1.0 - smoothstep(0.165, 0.195, wp.x));
    float clavEdge = smoothstep(0.006, 0.0095, abs(cy)) * (1.0 - smoothstep(0.0095, 0.014, abs(cy))) * smoothstep(0.025, 0.05, wp.x) * (1.0 - smoothstep(0.16, 0.19, wp.x));
    white = max(white, clav * 0.82 * smoothstep(0.05, 0.45, wNorm.z));
    ink = max(ink, clavEdge * 0.45 * smoothstep(0.05, 0.45, wNorm.z));
  }

  // 2. Wrist extensor/flexor retinaculum band (positioned cleanly right at the wrist joint y ≈ 0.884).
  if (wp.x > 0.25 && wp.y > 0.84 && wp.y < 0.93) {
    float wy = wp.y - (0.884 - (wp.x - 0.30) * 0.26);
    float band = 1.0 - smoothstep(0.007, 0.0105, abs(wy));
    float border = smoothstep(0.0055, 0.009, abs(wy)) * (1.0 - smoothstep(0.009, 0.0135, abs(wy)));
    white = max(white, band * 0.94);
    ink = max(ink, border * 0.80);
  }

  // 3. Ankle extensor retinaculum bands (front & sides only so rear Achilles stays uninterrupted).
  if (wp.x > 0.045 && wp.x < 0.145 && wp.y > 0.06 && wp.y < 0.16 && wp.z > -0.015) {
    float frontMask = smoothstep(-0.015, 0.022, wp.z);
    float ay1 = wp.y - 0.130;
    float band1 = (1.0 - smoothstep(0.0065, 0.0095, abs(ay1))) * frontMask;
    float border1 = smoothstep(0.005, 0.0085, abs(ay1)) * (1.0 - smoothstep(0.0085, 0.013, abs(ay1))) * frontMask;

    float ay2 = wp.y - (0.094 - (wp.x - 0.095) * 0.32);
    float band2 = (1.0 - smoothstep(0.006, 0.009, abs(ay2))) * smoothstep(0.0, 0.035, wp.z);
    float border2 = smoothstep(0.005, 0.008, abs(ay2)) * (1.0 - smoothstep(0.008, 0.012, abs(ay2))) * smoothstep(0.0, 0.035, wp.z);

    white = max(white, max(band1, band2) * 0.92);
    ink = max(ink, max(border1, border2) * 0.72);
  }

  // 4. Front linea alba & organic curved rectus abdominis tendinous intersections.
  if (uIsAbs > 0.5 && wp.z > 0.10) {
    // Tapered central linea alba (slightly wider near ribs, slender below navel).
    float albaW = mix(0.0045, 0.0085, smoothstep(0.95, 1.22, wp.y));
    float alba = (1.0 - smoothstep(albaW * 0.55, albaW * 1.35, wp.x)) * smoothstep(0.87, 0.94, wp.y) * (1.0 - smoothstep(1.22, 1.26, wp.y));
    // Three softly arched, tapered tendinous intersections (not flat horizontal bars!).
    float xFrac = clamp(wp.x / 0.068, 0.0, 1.0);
    float edgeFade = 1.0 - smoothstep(0.62, 1.0, xFrac);
    float halfH = mix(0.0065, 0.0032, xFrac);
    float arch = 0.007 * sin(xFrac * 3.14159);
    float t1 = 1.0 - smoothstep(halfH * 0.45, halfH * 1.45, abs(wp.y - (1.192 - wp.x * 0.08 + arch)));
    float t2 = 1.0 - smoothstep(halfH * 0.45, halfH * 1.45, abs(wp.y - (1.112 - wp.x * 0.06 + arch * 0.85)));
    float t3 = 1.0 - smoothstep(halfH * 0.45, halfH * 1.45, abs(wp.y - (1.032 - wp.x * 0.04 + arch * 0.7)));
    float inter = max(t1, max(t2, t3)) * edgeFade;
    // Soft outer rectus sheath border (linea semilunaris).
    float semi = (1.0 - smoothstep(0.0035, 0.0085, abs(wp.x - (0.066 - max(0.0, 1.02 - wp.y) * 0.14)))) * smoothstep(0.92, 1.02, wp.y) * (1.0 - smoothstep(1.19, 1.24, wp.y));
    white = max(white, max(alba * 0.88, max(inter * 0.72, semi * 0.52)));
    // Crisp dark crevice just beside linea alba & under each ab block.
    float rimAlba = smoothstep(albaW * 0.9, albaW * 1.45, wp.x) * (1.0 - smoothstep(albaW * 1.45, albaW * 2.2, wp.x)) * smoothstep(0.89, 0.95, wp.y);
    ink = max(ink, rimAlba * 0.38);
  }

  // 5. Front patella / knee tendon brightening (anatomical shield + patellar tendon).
  if (wp.z > 0.03 && wp.y > 0.36 && wp.y < 0.49 && wp.x > 0.065 && wp.x < 0.135) {
    float kx = (wp.x - 0.101) / 0.023;
    float ky = (wp.y - 0.438) / 0.030;
    float patella = 1.0 - smoothstep(0.32, 1.0, kx * kx + ky * ky);
    float ptX = (wp.x - 0.101) / 0.011;
    float patTendon = (1.0 - smoothstep(0.35, 1.0, abs(ptX))) * smoothstep(0.365, 0.39, wp.y) * (1.0 - smoothstep(0.415, 0.435, wp.y));
    float knee = max(patella * 0.62, patTendon * 0.54);
    white = max(white, knee * smoothstep(0.22, 0.72, wNorm.z));
  }

  // 6. Back vertebral spinous processes (clean oval bone bumps along spine, z < 0).
  if (wp.z < -0.01 && wp.y > 0.90 && wp.y < 1.48 && wp.x < 0.022) {
    float vertPhase = fract(wp.y * 42.0) - 0.5;
    float bump = 1.0 - smoothstep(0.22, 0.46, length(vec2(wp.x / 0.009, vertPhase * 1.45)));
    float midLine = 1.0 - smoothstep(0.0025, 0.0065, wp.x);
    float yMask = smoothstep(0.90, 0.94, wp.y) * (1.0 - smoothstep(1.45, 1.49, wp.y));
    white = max(white, max(bump * 0.92, midLine * 0.48) * yMask);
    float bumpRing = smoothstep(0.32, 0.44, length(vec2(wp.x / 0.0095, vertPhase * 1.45))) * (1.0 - smoothstep(0.44, 0.58, length(vec2(wp.x / 0.0095, vertPhase * 1.45)))) * yMask;
    ink = max(ink, bumpRing * 0.55);
  }

  // 7. Back scapular spine ridge (sleek curved bone ridge across upper back).
  if (wp.z < -0.01 && wp.x > 0.05 && wp.x < 0.195 && wp.y > 1.35 && wp.y < 1.46) {
    float sy = wp.y - (1.376 + (wp.x - 0.05) * 0.27);
    float scap = (1.0 - smoothstep(0.0028, 0.0065, abs(sy))) * smoothstep(0.05, 0.075, wp.x) * (1.0 - smoothstep(0.175, 0.195, wp.x));
    float scapBorder = smoothstep(0.004, 0.007, abs(sy)) * (1.0 - smoothstep(0.007, 0.011, abs(sy))) * smoothstep(0.055, 0.08, wp.x) * (1.0 - smoothstep(0.17, 0.19, wp.x));
    white = max(white, scap * 0.78);
    ink = max(ink, scapBorder * 0.42);
  }

  // 8. Back thoracolumbar fascia (organic tapered V-aponeurosis) & curved iliac crest rim.
  if (wp.z < -0.005 && wp.y > 0.91 && wp.y < 1.06 && wp.x < 0.15) {
    float dy = (wp.y - 0.975) / 0.075;
    float taper = max(0.0, 1.0 - abs(dy));
    float diamondW = 0.044 * pow(taper, 1.25);
    float lumbar = (1.0 - smoothstep(diamondW * 0.4, diamondW + 0.015, wp.x)) * smoothstep(0.91, 0.955, wp.y) * (1.0 - smoothstep(1.015, 1.055, wp.y));
    // Smoothly arched iliac crest curving downward over the outer hip.
    float ix = max(0.0, wp.x - 0.045);
    float iy = wp.y - (0.988 - ix * 0.22 - ix * ix * 2.8);
    float crest = (1.0 - smoothstep(0.0025, 0.0062, abs(iy))) * smoothstep(0.045, 0.072, wp.x) * (1.0 - smoothstep(0.118, 0.140, wp.x));
    white = max(white, max(lumbar * 0.54, crest * 0.68));
  }

  return vec2(clamp(white, 0.0, 1.0), clamp(ink, 0.0, 1.0));
}
`

const HEAD_DETAIL_GLSL = /* glsl */ `
varying vec3 vHeadUnit;

float headGauss(float d2, float w) {
  return exp(-d2 / (w * w));
}

/**
 * Per-fragment anatomical head illustration: returns vec3(shadeMul, inkWeight, scleraBoost)
 * evaluated directly from unit-sphere coordinates so eyebrows, eyelids, calm white eyes,
 * nostrils, lips, cheek planes, ear contours, and occipital shading render razor-sharp.
 */
vec3 kasHeadIllustrate(vec3 u) {
  float x = u.x;
  float y = u.y;
  float z = u.z;
  float ax = abs(x);
  float front = smoothstep(-0.05, 0.35, z);
  float back = smoothstep(-0.05, 0.42, -z);

  float shade = 1.0;
  float ink = 0.0;
  float sclera = 0.0;

  // --- Front facial features (heroic human proportions: eyes at midline, bold brows & mouth) ---
  if (z > -0.1) {
    // Bold masculine anatomical eyebrows (sharp dark arch right above orbits).
    float browCurve = 0.118 - 0.035 * pow((ax - 0.30) * 2.6, 2.0) + 0.015 * smoothstep(0.12, 0.34, ax);
    float browH = mix(0.030, 0.020, smoothstep(0.14, 0.56, ax));
    float browD = (y - browCurve) / browH;
    float browMask = smoothstep(0.065, 0.12, ax) * (1.0 - smoothstep(0.52, 0.62, ax)) * front;
    float brow = (1.0 - smoothstep(0.45, 1.02, abs(browD))) * browMask;
    ink = max(ink, brow * 0.94);

    // Deep eye socket shading & wider almond eye opening (calm statue sclera + crisp bold eyelids).
    float ex = ax - 0.35;
    float ey = y - 0.005;
    float socket = headGauss(ex * ex * 20.0 + ey * ey * 32.0, 0.50) * front;
    float eyeSpan = 1.0 - smoothstep(0.11, 0.175, abs(ex));
    float archUp = 0.032 * cos(clamp(ex / 0.165, -1.0, 1.0) * 1.5708);
    float archDn = -0.023 * cos(clamp(ex / 0.165, -1.0, 1.0) * 1.5708);
    float insideEye = smoothstep(archDn - 0.004, archDn + 0.006, ey) * (1.0 - smoothstep(archUp - 0.006, archUp + 0.004, ey)) * eyeSpan * front;
    float upperLash = (1.0 - smoothstep(0.006, 0.015, abs(ey - archUp))) * eyeSpan * front;
    float lowerLash = (1.0 - smoothstep(0.004, 0.011, abs(ey - archDn))) * eyeSpan * front;
    float lidCrease = (1.0 - smoothstep(0.004, 0.012, abs(ey - (archUp + 0.034)))) * (1.0 - smoothstep(0.115, 0.185, abs(ex))) * front;
    float canthus = headGauss((ax - 0.17) * (ax - 0.17) * 150.0 + (ey + 0.005) * (ey + 0.005) * 170.0, 0.36) * front;

    sclera = max(sclera, insideEye * 0.93);
    ink = max(ink, max(upperLash * 0.96, max(lowerLash * 0.68, max(lidCrease * 0.64, canthus * 0.55))));
    shade *= 1.0 - 0.48 * socket * (1.0 - insideEye);

    // Nose: bright central nasal dorsum & tip, strong side shadows, crisp dark nostrils & alar contours.
    float noseLen = smoothstep(-0.33, -0.20, y) * (1.0 - smoothstep(0.04, 0.16, y));
    float noseHighlight = headGauss(ax * ax * 130.0, 0.38) * noseLen * front;
    float noseTipLight = headGauss(ax * ax * 105.0 + (y + 0.245) * (y + 0.245) * 130.0, 0.38) * front;
    float noseSide = headGauss((ax - 0.135) * (ax - 0.135) * 110.0 + (y + 0.12) * (y + 0.12) * 16.0, 0.42) * front;
    float nostril = (1.0 - smoothstep(0.018, 0.036, length(vec2((ax - 0.088) * 1.1, (y + 0.305) * 1.75)))) * front;
    float underNose = headGauss(ax * ax * 48.0 + (y + 0.326) * (y + 0.326) * 300.0, 0.34) * front;
    float alarLine = (1.0 - smoothstep(0.005, 0.013, abs(length(vec2((ax - 0.125) * 1.15, (y + 0.272) * 1.35)) - 0.046))) * smoothstep(0.105, 0.135, ax) * front;
    ink = max(ink, max(nostril * 0.94, max(underNose * 0.62, alarLine * 0.62)));
    shade *= 1.0 - 0.34 * noseSide + 0.20 * noseHighlight + 0.24 * noseTipLight;

    // Mouth: broader calm masculine lips, crisp dark parting line, shadowed upper lip, lit lower lip.
    float mouthSpan = 1.0 - smoothstep(0.19, 0.285, ax);
    float mouthCurve = -0.525 - 0.012 * smoothstep(0.14, 0.27, ax);
    float mouthLine = (1.0 - smoothstep(0.005, 0.013, abs(y - mouthCurve))) * mouthSpan * front;
    float upperLip = smoothstep(mouthCurve, mouthCurve + 0.012, y) * (1.0 - smoothstep(mouthCurve + 0.038, mouthCurve + 0.054, y)) * (1.0 - smoothstep(0.16, 0.26, ax)) * front;
    float lowerLip = smoothstep(mouthCurve - 0.052, mouthCurve - 0.034, y) * (1.0 - smoothstep(mouthCurve - 0.012, mouthCurve - 0.002, y)) * (1.0 - smoothstep(0.14, 0.24, ax)) * front;
    float underLip = headGauss(ax * ax * 22.0 + (y + 0.618) * (y + 0.618) * 350.0, 0.36) * front;
    float chinLight = headGauss(ax * ax * 20.0 + (y + 0.75) * (y + 0.75) * 32.0, 0.46) * front;
    ink = max(ink, max(mouthLine * 0.94, underLip * 0.64));
    shade *= 1.0 - 0.38 * upperLip + 0.22 * lowerLip + 0.18 * chinLight;

    // Sculpted anatomical plane breaks: temples, cheekbones, buccal hollows, and jawline.
    float temple = headGauss((ax - 0.80) * (ax - 0.80) * 6.5 + (y - 0.22) * (y - 0.22) * 5.0 + (z - 0.22) * (z - 0.22) * 4.0, 0.56);
    float templeLine = (1.0 - smoothstep(0.008, 0.022, abs(ax - (0.58 + 0.08 * smoothstep(0.06, 0.52, y))))) * smoothstep(-0.04, 0.08, y) * (1.0 - smoothstep(0.42, 0.60, y)) * front;
    float zygomaLight = headGauss((ax - 0.50) * (ax - 0.50) * 18.0 + (y + 0.12) * (y + 0.12) * 22.0, 0.48) * front;
    float hollow = headGauss((ax - 0.46) * (ax - 0.46) * 14.0 + (y + 0.40) * (y + 0.40) * 15.0, 0.48) * front;
    float jawPlane = headGauss((ax - 0.54) * (ax - 0.54) * 20.0 + (y + 0.56) * (y + 0.56) * 18.0, 0.48) * front;
    float foreheadLight = headGauss(ax * ax * 4.2 + (y - 0.44) * (y - 0.44) * 6.5, 0.60) * front;
    shade *= 1.0 - 0.30 * temple - 0.32 * hollow - 0.22 * jawPlane + 0.18 * zygomaLight + 0.20 * foreheadLight;
    ink = max(ink, templeLine * 0.44);
  }

  // --- Sculpted human ear details (helix rim & dark inner concha) ---
  float earSide = smoothstep(0.87, 0.965, ax);
  if (earSide > 0.01) {
    float earU = (y + 0.12) / 0.18;
    float earZCenter = -0.075 - 0.035 * earU;
    float earV = (z - earZCenter) / 0.105;
    float earConcha = (1.0 - smoothstep(0.28, 0.82, (earU + 0.05) * (earU + 0.05) / 0.35 + (earV - 0.15) * (earV - 0.15) / 0.40)) * earSide;
    float earRim = (1.0 - smoothstep(0.06, 0.16, abs(sqrt(earU * earU + earV * earV) - 0.84))) * earSide;
    ink = max(ink, max(earConcha * 0.70, earRim * 0.46));
    shade *= 1.0 - 0.28 * earConcha;
  }

  // --- Back of head anatomical planes & occipital crease ---
  if (z < 0.08) {
    float crownLight = headGauss(ax * ax * 3.8 + (y - 0.42) * (y - 0.42) * 5.2 + (z + 0.62) * (z + 0.62) * 3.8, 0.66) * back;
    float crownPlaneLine = (1.0 - smoothstep(0.018, 0.045, abs(length(vec2(ax * 1.15, (y - 0.35) * 1.35)) - 0.50))) * back;
    float occipShadow = smoothstep(0.10, 0.78, -y) * back;
    float sideShadow = smoothstep(0.42, 0.86, ax) * back;
    float nuchalY = y + 0.38 - 0.10 * cos(min(1.0, ax / 0.55) * 3.14159);
    float nuchalLine = (1.0 - smoothstep(0.012, 0.032, abs(nuchalY))) * smoothstep(0.0, 0.22, 0.60 - ax) * back;
    float occipGroove = (1.0 - smoothstep(0.012, 0.032, ax)) * smoothstep(0.22, 0.52, -y) * (1.0 - smoothstep(0.75, 0.94, -y)) * back;

    shade *= 1.0 + 0.22 * crownLight - 0.28 * occipShadow - 0.22 * sideShadow;
    ink = max(ink, max(crownPlaneLine * 0.24, max(nuchalLine * 0.42, occipGroove * 0.58)));
  }

  return vec3(clamp(shade, 0.24, 1.28), clamp(ink, 0.0, 0.96), clamp(sclera, 0.0, 0.95));
}
`

/**
 * Shared render-pass switch for renderMaps.ts:
 *   0 = shaded anatomical illustration
 *   1 = flat colour (masks, muscle IDs, tissue kind)
 *   2 = view-space normal (RG) + linear depth (B) for smooth pen-and-ink edge detection
 */
export const RENDER_MODE = { value: 0 }
/** Backwards-compatible alias. */
export const FLAT_MODE = RENDER_MODE

export function applyMuscleLook(mat: THREE.MeshPhysicalMaterial, look: MuscleLook, worldScale: number) {
  const flatColor = (mat.userData.flatColor ??= { value: new THREE.Vector3() }) as { value: THREE.Vector3 }
  const a = look.axis.clone().normalize()
  // Always orient axisB in the XY screen plane perpendicular to `a` so fibres never form depth bullseyes.
  const zHelper = Math.abs(a.z) < 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0)
  const b = new THREE.Vector3().crossVectors(a, zHelper).normalize()
  const c = new THREE.Vector3().crossVectors(a, b).normalize()

  // Parallel frequencies in world metres: ~4.0 mm across fibres, ~7 cm along them.
  const across = 250
  const along = 14

  const useFan = Boolean(look.fanOrigin && look.fanRef)
  const fanOrigin = (look.fanOrigin ?? new THREE.Vector3()).clone()
  const fanRef = (look.fanRef ?? new THREE.Vector3(-1, 0, 0)).clone().normalize()
  // Keep fanB in the XY screen plane so radiating fibres sweep cleanly without depth-contour rings.
  const fanZ = Math.abs(fanRef.z) < 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)
  const fanB = new THREE.Vector3().crossVectors(fanRef, fanZ).normalize()
  const fanC = new THREE.Vector3().crossVectors(fanRef, fanB).normalize()
  const isHead = Boolean(look.isHead)

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uInflate = { value: look.inflate / worldScale }
    shader.uniforms.uFibre = { value: look.fibre }
    shader.uniforms.uFibreInk = { value: look.fibreInk ?? (look.fibre > 0 ? 0.56 : 0) }
    shader.uniforms.uUseFan = { value: useFan ? 1 : 0 }
    shader.uniforms.uAxisA = { value: a.clone().multiplyScalar(along) }
    shader.uniforms.uAxisB = { value: b.clone().multiplyScalar(across) }
    shader.uniforms.uAxisC = { value: c.clone().multiplyScalar(across * 0.2) }
    shader.uniforms.uFanOrigin = { value: fanOrigin }
    shader.uniforms.uFanB = { value: fanB }
    shader.uniforms.uFanC = { value: fanC }
    shader.uniforms.uFanFreq = { value: look.fanFreq ?? 52 }
    shader.uniforms.uEdge = { value: look.edge ?? 0.14 }
    shader.uniforms.uIsAbs = { value: look.isAbs ? 1 : 0 }
    shader.uniforms.uBodyAccents = { value: look.bodyAccents ? 1 : 0 }
    shader.uniforms.uRenderMode = RENDER_MODE
    shader.uniforms.uFlatColor = flatColor

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uInflate;
        varying vec3 vKasWorld;
        varying vec3 vKasWorldNorm;
        varying float vKasViewZ;
        ${isHead ? 'attribute vec3 aHeadUnit;\nvarying vec3 vHeadUnit;' : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed += normalize(objectNormal) * uInflate;
        vec4 kasWp = modelMatrix * vec4(transformed, 1.0);
        vKasWorld = vec3(abs(kasWp.x), kasWp.y, kasWp.z);
        vKasWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
        ${isHead ? 'vHeadUnit = aHeadUnit;' : ''}`,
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
        varying vec3 vKasWorldNorm;
        varying float vKasViewZ;
        ${isHead ? HEAD_DETAIL_GLSL : ''}
        ${look.fibre > 0 ? NOISE_GLSL : ''}
        ${ANATOMY_BANDS_GLSL}`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        if (uRenderMode > 1.5) {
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
        float kasBandWhite = 0.0;
        float kasBandInk = 0.0;
        ${
          !isHead
            ? `{
          vec2 kb = kasTendonAccents(vKasWorld, normalize(vKasWorldNorm));
          kasBandWhite = kb.x;
          kasBandInk = kb.y;
        }`
            : ''
        }
        ${
          look.fibre > 0
            ? `{
          vec3 q = kasFibreCoords(vKasWorld);
          float h = kasFibreSignal(q);
          float w = length(fwidth(q.yz));
          float fade = (1.0 - smoothstep(0.95, 2.4, w)) * (1.0 - kasBandWhite * 0.92);
          float groove = smoothstep(0.14, 0.86, h);
          float darkVein = smoothstep(0.08, 0.36, h);
          float toneMul = mix(1.0 - uFibreInk, 1.0 + uFibreInk * 0.45, groove) * mix(0.58, 1.0, darkVein);
          diffuseColor.rgb *= mix(1.0, toneMul, fade);
        }`
            : ''
        }
        ${
          !isHead
            ? `if (kasBandWhite > 0.01) {
          // Lift albedo to luminous silvery-white tendon so PBR lighting & N8AO shade it organically.
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.93, 0.94), kasBandWhite);
        }`
            : ''
        }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{
          float ndv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
          float edgeKeep = mix(uEdge, 0.48, kasBandWhite);
          outgoingLight *= mix(edgeKeep, 1.0, smoothstep(0.02, 0.72, ndv));
          ${
            isHead
              ? `
          vec3 hd = kasHeadIllustrate(normalize(vHeadUnit));
          outgoingLight *= hd.x;
          outgoingLight = mix(outgoingLight, vec3(0.010), hd.y);
          outgoingLight = mix(outgoingLight, vec3(0.90), hd.z);`
              : `
          if (kasBandInk > 0.01) {
            outgoingLight *= 1.0 - kasBandInk * 0.76;
          }`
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
          float fade = (1.0 - smoothstep(0.95, 2.4, w)) * (1.0 - kasBandWhite * 0.9);
          if (fade > 0.0) {
            normal = kasPerturb(-vViewPosition, normal, vec2(dFdx(h), dFdy(h)) * uFibre * fade, faceDirection);
          }
        }`,
      )
    }
  }
  mat.customProgramCacheKey = () => `kas5-${look.fibre > 0 ? 'f' : 'n'}-${isHead ? 'h' : 'b'}`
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
