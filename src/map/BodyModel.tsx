import { useEffect, useMemo, useState } from 'react'
import { useGLTF } from '@react-three/drei'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { MUSCLE_BY_ID, MUSCLE_IDS } from '../lib/muscles'
import { cssVar } from '../lib/muscleColor'
import { useUi } from '../store/ui'

export const MODEL_URL = `${import.meta.env.BASE_URL}models/muscles.glb`

/** Drag distance (px) above which a pointer-up is a rotation, not a tap. */
const TAP_SLOP = 6

type Kind = 'muscle' | 'base_muscle' | 'tendon' | 'bone'

interface Part {
  mesh: THREE.Mesh
  kind: Kind
  id: string | null
  mat: THREE.MeshPhysicalMaterial
}

export interface MuscleBounds {
  center: THREE.Vector3
  size: number
}

/**
 * Pushes muscle surfaces outward along their normals so the anatomical
 * mesh reads as a trained, defined body.
 */
function makeMuscular(mat: THREE.MeshPhysicalMaterial, inflate: number) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uInflate = { value: inflate }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uInflate;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed += normalize(objectNormal) * uInflate;',
      )
  }
  mat.customProgramCacheKey = () => `muscular-${inflate}`
}

/** Bigger muscles get more mass so the silhouette reads as athletic. */
const INFLATE: Record<string, number> = {
  chest_upper: 0.015, chest_mid: 0.018, chest_lower: 0.015,
  front_delts: 0.016, side_delts: 0.019, rear_delts: 0.014,
  biceps: 0.015, triceps: 0.015, brachialis: 0.009, brachioradialis: 0.008,
  forearm_flexors: 0.007, forearm_extensors: 0.007,
  lats: 0.014, upper_traps: 0.017, mid_traps: 0.011, lower_traps: 0.009, teres_major: 0.01,
  quads: 0.017, hamstrings: 0.014, adductors: 0.01, glute_max: 0.015, glute_med: 0.01,
  gastrocnemius: 0.014, soleus: 0.009, abs: 0.007, obliques: 0.009, serratus: 0.008, neck: 0.008,
}

function classify(obj: THREE.Object3D): { kind: Kind; id: string | null } {
  for (let o: THREE.Object3D | null = obj; o; o = o.parent) {
    if (MUSCLE_IDS.has(o.name)) return { kind: 'muscle', id: o.name }
    if (o.name.startsWith('base_muscle')) return { kind: 'base_muscle', id: null }
    if (o.name.startsWith('base_tendon')) return { kind: 'tendon', id: null }
    if (o.name.startsWith('base_bone')) return { kind: 'bone', id: null }
  }
  return { kind: 'base_muscle', id: null }
}

interface Props {
  theme: 'light' | 'dark'
  onBounds: (b: Record<string, MuscleBounds>) => void
}

export default function BodyModel({ theme, onBounds }: Props) {
  const { scene } = useGLTF(MODEL_URL)
  const selected = useUi((s) => s.selected)
  const select = useUi((s) => s.select)
  const invalidate = useThree((s) => s.invalidate)
  const [hovered, setHovered] = useState<string | null>(null)

  const parts = useMemo(() => {
    const list: Part[] = []
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const { kind, id } = classify(mesh)
      // Own material per mesh: the GLB shares materials between muscles.
      // Kept on userData so a second memo run (StrictMode) reuses it.
      let mat = mesh.userData.ownMat as THREE.MeshPhysicalMaterial | undefined
      if (!mat) {
        mat = new THREE.MeshPhysicalMaterial({
          roughness: kind === 'bone' ? 0.75 : 0.48,
          metalness: 0,
          clearcoat: kind === 'muscle' || kind === 'base_muscle' ? 0.35 : 0.1,
          clearcoatRoughness: 0.45,
          sheen: kind === 'tendon' ? 0.6 : 0.25,
          sheenRoughness: 0.5,
        })
        if (kind === 'muscle' || kind === 'base_muscle') {
          makeMuscular(mat, id ? (INFLATE[id] ?? 0.006) : 0.005)
        }
        const old = mesh.material
        ;(Array.isArray(old) ? old : [old]).forEach((m) => m.dispose())
        mesh.material = mat
        mesh.userData.ownMat = mat
      }
      mesh.castShadow = false
      mesh.receiveShadow = false
      list.push({ mesh, kind, id, mat })
    })
    return list
  }, [scene])

  // Bounds per muscle, used by the camera to frame a selection.
  useEffect(() => {
    scene.updateMatrixWorld(true)
    const boxes: Record<string, THREE.Box3> = {}
    for (const p of parts) {
      if (!p.id) continue
      const b = new THREE.Box3().setFromObject(p.mesh)
      boxes[p.id] = boxes[p.id] ? boxes[p.id].union(b) : b
    }
    const out: Record<string, MuscleBounds> = {}
    for (const [id, b] of Object.entries(boxes)) {
      const size = new THREE.Vector3()
      b.getSize(size)
      out[id] = { center: b.getCenter(new THREE.Vector3()), size: Math.max(size.x, size.y, size.z) }
    }
    onBounds(out)
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__kasBounds = out
  }, [parts, scene, onBounds])

  // Colours: everything grey, the selection red. Deep selections ghost the layers above.
  useEffect(() => {
    const grey = new THREE.Color(cssVar('--m-none'))
    const tendon = new THREE.Color(cssVar('--m-tendon'))
    const bone = new THREE.Color(cssVar('--m-bone'))
    const red = new THREE.Color(cssVar('--m-high'))
    const accent = new THREE.Color(cssVar('--accent'))
    const deepMode = !!(selected && MUSCLE_BY_ID[selected]?.deep)
    for (const p of parts) {
      const isSel = p.id !== null && p.id === selected
      const base = p.kind === 'tendon' ? tendon : p.kind === 'bone' ? bone : grey
      p.mat.color.copy(isSel ? red : base)
      const hover = !isSel && p.id !== null && p.id === hovered
      p.mat.emissive.copy(hover ? accent : new THREE.Color(0))
      p.mat.emissiveIntensity = hover ? 0.22 : 0
      const ghost =
        deepMode && !isSel && (p.kind === 'base_muscle' || (p.kind === 'muscle' && !MUSCLE_BY_ID[p.id!]?.deep))
      p.mat.transparent = ghost
      p.mat.opacity = ghost ? 0.13 : 1
      p.mat.depthWrite = !ghost
      p.mesh.renderOrder = ghost ? 2 : 0
      p.mat.needsUpdate = true
    }
    invalidate()
  }, [parts, selected, hovered, theme, invalidate])

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : ''
    return () => {
      document.body.style.cursor = ''
    }
  }, [hovered])

  const idOf = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    // While a deep muscle is shown, ghosted layers must not swallow the tap.
    const deepMode = !!(selected && MUSCLE_BY_ID[selected]?.deep)
    for (const hit of e.intersections) {
      const c = classify(hit.object)
      if (deepMode && (c.kind === 'base_muscle' || (c.id && !MUSCLE_BY_ID[c.id]?.deep))) continue
      return c.id
    }
    return null
  }

  return (
    <primitive
      object={scene}
      scale={[1.07, 1, 1.07]}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation()
        if (e.delta > TAP_SLOP) return
        const id = idOf(e)
        if (id) select(id)
      }}
      onPointerMove={(e: ThreeEvent<PointerEvent>) => {
        if (e.pointerType !== 'mouse') return
        e.stopPropagation()
        const id = idOf(e)
        if (id !== hovered) setHovered(id)
      }}
      onPointerOut={() => setHovered(null)}
    />
  )
}

useGLTF.preload(MODEL_URL)
