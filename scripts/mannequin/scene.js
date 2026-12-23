// The studio: lights, floor, materials and equipment. Renders one frame at a time for render.mjs.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { loadBody, deform, refine, Pose, V } from './body.js'
import { glowOf } from './muscles.js'
import { MOVES } from './moves.js'

const W = 1280, H = 720
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setSize(W, H); renderer.setPixelRatio(2)
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0
document.body.append(renderer.domElement)
const scene = new THREE.Scene()
scene.background = new THREE.Color(0x040404); scene.fog = new THREE.Fog(0x040404, 4.5, 9)
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
scene.environmentIntensity = 0.1
const light = (color, power, x, y, z, shadow) => {
  const l = new THREE.DirectionalLight(color, power); l.position.set(x, y, z); l.target.position.set(0, 0.8, 0); scene.add(l, l.target)
  if (shadow) { l.castShadow = true; l.shadow.mapSize.set(4096, 4096); Object.assign(l.shadow.camera, { left: -1.7, right: 1.7, top: 1.9, bottom: -1.5, near: 0.5, far: 9 }); l.shadow.radius = 5; l.shadow.bias = -0.0003; l.shadow.normalBias = 0.012 }
  return l
}
const key = light(0xffffff, 2.3, 1.8, 3.6, 2.6, true), rimL = light(0xdfe8ff, 1.6, -2.6, 2.6, -2.4), rimR = light(0xffffff, 1.2, 2.8, 1.8, -2.2)
const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 1, envMapIntensity: 0 }))
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor)

const skin = new THREE.MeshPhysicalMaterial({ color: 0x6d6f72, roughness: 0.5 })
const glowing = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 glow; varying vec2 vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;')
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGlow;')
    .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 hot = vec3(0.62, 0.03, 0.02), warm = vec3(0.68, 0.2, 0.03);
      float a = clamp(vGlow.x, 0., 1.), b = clamp(vGlow.y, 0., 1.) * (1. - a);
      diffuseColor.rgb = mix(mix(diffuseColor.rgb, warm, b * .8), hot, a * .85);`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += hot * a * .22 + warm * b * .12;')
}
const cloth = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.95, side: THREE.DoubleSide })
const hem = { value: new THREE.Vector2() }
// The shorts end on a clean line, and the skin under them is not drawn, so it can never poke through.
const cut = (test) => (s) => {
  glowing(s); s.uniforms.hem = hem
  s.vertexShader = s.vertexShader.replace('varying vec2 vGlow;', 'varying vec2 vGlow; attribute float level; varying float vLevel;').replace('vGlow = glow;', 'vGlow = glow; vLevel = level;')
  s.fragmentShader = s.fragmentShader.replace('varying vec2 vGlow;', 'varying vec2 vGlow; varying float vLevel; uniform vec2 hem;').replace('vec3 hot =', `if (${test}) discard;\nvec3 hot =`)
}
cloth.onBeforeCompile = cut('vLevel < hem.x || vLevel > hem.y'); cloth.customProgramCacheKey = () => 'cloth'
skin.onBeforeCompile = cut('vLevel > hem.x + .002 && vLevel < hem.y - .002')
export const steel = new THREE.MeshStandardMaterial({ color: 0xb9bcc0, metalness: 1, roughness: 0.28 })
export const rubber = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.6, metalness: 0.2 })
export const pad = new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.8 })
export const wood = new THREE.MeshStandardMaterial({ color: 0x35302b, roughness: 0.85 })

const cam = new THREE.PerspectiveCamera(26, W / H, 0.1, 30)
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W * 2, H * 2, { type: THREE.HalfFloatType, samples: 8 }))
composer.setPixelRatio(2); composer.setSize(W, H)
composer.addPass(new RenderPass(scene, cam))
const ao = new GTAOPass(scene, cam, W, H); ao.updateGtaoMaterial({ radius: 0.09, distanceExponent: 1.4, thickness: 1, scale: 1.1, samples: 16 }); composer.addPass(ao)
composer.addPass(new OutputPass())

const man = await loadBody('/mh/')
const pose = new Pose(man.bones, man.order)
const build = (m, mat) => { const g = new THREE.BufferGeometry(); g.setIndex(m.sub.index); g.setAttribute('position', new THREE.BufferAttribute(refine(m, m.rest), 3)); const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; scene.add(o); return o }
const bodyMesh = build(man.body, skin), shortMesh = build(man.shorts, cloth)
hem.value.set(...man.hem)
const restFine = refine(man.body, man.body.rest), restCloth = refine(man.shorts, man.shorts.rest)
const level = (p) => new THREE.BufferAttribute(new Float32Array(p.length / 3).map((_, i) => (Math.abs(p[i * 3]) < 0.32 ? p[i * 3 + 1] : 9)), 1)
shortMesh.geometry.setAttribute('level', level(restCloth)); bodyMesh.geometry.setAttribute('level', level(restFine))
let props, move
window.load = (id) => {
  if (props) scene.remove(props)
  props = new THREE.Group(); scene.add(props); move = MOVES[id]
  for (const [o, rest, on] of [[bodyMesh, restFine, () => true], [shortMesh, restCloth, (n) => /glutes/.test(n)]]) o.geometry.setAttribute('glow', new THREE.BufferAttribute(glowOf(rest, man.bones, (move.hot ?? []).filter(on), (move.warm ?? []).filter(on)), 2))
  move.setup?.(props)
  props.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } })
  const c = move.cam ?? {}
  cam.position.set(...(c.from ?? [1.6, 1.15, 5])); cam.lookAt(...(c.at ?? [0, 0.92, 0])); cam.fov = c.fov ?? 26; cam.updateProjectionMatrix()
  key.position.set(...(c.key ?? [1.8, 3.6, 2.6]))
  return move.seconds ?? 4
}
/** t runs 0..1 over one repetition; s is how far into the movement (0 start, 1 end). */
const ease = (x) => x * x * x * (x * (6 * x - 15) + 10)
const effort = (t) => (t < 0.08 ? 0 : t < 0.42 ? ease((t - 0.08) / 0.34) : t < 0.52 ? 1 : t < 0.92 ? 1 - ease((t - 0.52) / 0.4) : 0)
window.frame = (t, png = false) => {
  pose.reset(); const info = move.pose(pose, effort(t), props)
  for (const [m, o] of [[man.body, bodyMesh], [man.shorts, shortMesh]]) { o.geometry.attributes.position.array.set(deform(m, man.bones)); o.geometry.attributes.position.needsUpdate = true; o.geometry.computeVertexNormals() }
  composer.render()
  return [renderer.domElement.toDataURL(png ? 'image/png' : 'image/jpeg', 0.97), info ?? null]
}
window.man = man
window.ready = true
