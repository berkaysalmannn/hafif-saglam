import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import BodyModel, { type MuscleBounds } from './BodyModel'
import { MUSCLE_BY_ID } from '../lib/muscles'
import { cssVar } from '../lib/muscleColor'
import { prefersReducedMotion } from '../lib/theme'
import { useUi, type CameraView } from '../store/ui'

const HOME_TARGET = new THREE.Vector3(0, 1.02, 0)
const HOME_DIST = 4.6
const POLAR = 1.45 // a touch above eye level
const AZIMUTH: Record<CameraView, number> = { front: 0, back: Math.PI, side: Math.PI / 2 }

interface Goal {
  target: THREE.Vector3
  azimuth: number | null // null = keep current
  dist: number
}

function shortestAngle(from: number, to: number) {
  let d = (to - from) % (Math.PI * 2)
  if (d > Math.PI) d -= Math.PI * 2
  if (d < -Math.PI) d += Math.PI * 2
  return from + d
}

/** Smoothly flies the orbit camera to a goal, rendering only while moving. */
function CameraRig({ bounds }: { bounds: Record<string, MuscleBounds> }) {
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null
  const camera = useThree((s) => s.camera)
  const invalidate = useThree((s) => s.invalidate)
  const selected = useUi((s) => s.selected)
  const cameraView = useUi((s) => s.cameraView)
  const nonce = useUi((s) => s.cameraNonce)
  const anim = useRef<{ from: Goal & { azimuth: number; polar: number }; to: Goal & { azimuth: number }; t: number } | null>(null)

  const current = useCallback(() => {
    const off = camera.position.clone().sub(controls!.target)
    const sph = new THREE.Spherical().setFromVector3(off)
    return { target: controls!.target.clone(), azimuth: sph.theta, polar: sph.phi, dist: sph.radius }
  }, [camera, controls])

  const fly = useCallback(
    (goal: Goal) => {
      if (!controls) return
      const from = current()
      const az = goal.azimuth === null ? from.azimuth : shortestAngle(from.azimuth, goal.azimuth)
      anim.current = { from, to: { ...goal, azimuth: az }, t: prefersReducedMotion() ? 1 : 0 }
      invalidate()
    },
    [controls, current, invalidate],
  )

  useEffect(() => {
    if (!selected) return
    const b = bounds[selected]
    if (!b) return
    const views = MUSCLE_BY_ID[selected]?.views ?? []
    let azimuth: number | null = null
    if (b.center.z < -0.015) azimuth = AZIMUTH.back
    else if (b.center.z > 0.015) azimuth = AZIMUTH.front
    else if (views.length === 1) azimuth = AZIMUTH[views[0]]
    const cam = camera as THREE.PerspectiveCamera
    const tanV = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))
    const tanH = tanV * cam.aspect
    // Fit the muscle with room around it, in whichever direction is tighter.
    const dist = THREE.MathUtils.clamp(Math.max((b.size * 1.6) / tanV, (b.size * 1.25) / tanH), 1.6, 4)
    // On phones the panel covers the lower half: lift the muscle into the visible part.
    const sheet = window.innerWidth < 1024 ? 0.38 : 0
    const halfH = tanV * dist
    fly({
      target: new THREE.Vector3(0, b.center.y - sheet * halfH, 0),
      azimuth,
      dist,
    })
  }, [selected, bounds, fly, camera])

  useEffect(() => {
    if (nonce === 0) return
    fly({ target: HOME_TARGET.clone(), azimuth: AZIMUTH[cameraView], dist: HOME_DIST })
  }, [nonce, cameraView, fly])

  useFrame((_, dt) => {
    const a = anim.current
    if (!a || !controls) return
    a.t = Math.min(1, a.t + dt / 0.75)
    const k = 1 - Math.pow(1 - a.t, 3)
    const target = a.from.target.clone().lerp(a.to.target, k)
    const az = THREE.MathUtils.lerp(a.from.azimuth, a.to.azimuth, k)
    const polar = THREE.MathUtils.lerp(a.from.polar, POLAR, k)
    const dist = THREE.MathUtils.lerp(a.from.dist, a.to.dist, k)
    controls.target.copy(target)
    camera.position.copy(target).add(new THREE.Vector3().setFromSphericalCoords(dist, polar, az))
    controls.update()
    if (a.t >= 1) anim.current = null
    else invalidate()
  })

  return null
}

/** Renders once more after layout settles (demand frameloop). */
function Kick() {
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    const ids = [requestAnimationFrame(() => invalidate()), window.setTimeout(() => invalidate(), 300)]
    return () => {
      cancelAnimationFrame(ids[0])
      clearTimeout(ids[1])
    }
  }, [invalidate])
  return null
}

function Environment() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    scene.environmentIntensity = 0.12
    return () => {
      env.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])
  return null
}

interface Props {
  theme: 'light' | 'dark'
}

export default function Scene({ theme }: Props) {
  const [bounds, setBounds] = useState<Record<string, MuscleBounds>>({})
  const colors = useMemo(
    () => ({
      bg: cssVar('--scene-bg'),
      floor: cssVar('--scene-floor'),
      key: cssVar('--scene-key'),
      rim: cssVar('--scene-rim'),
    }),
    [theme],
  )
  const dark = theme === 'dark'

  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ fov: 26, near: 0.05, far: 50, position: [0, 1.2, HOME_DIST] }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      style={{ touchAction: 'none' }}
    >
      <color attach="background" args={[colors.bg]} />
      <Environment />
      <hemisphereLight args={[colors.key, colors.floor, dark ? 0.15 : 0.3]} />
      <directionalLight position={[2.2, 4, 3.2]} intensity={dark ? 0.9 : 1.0} color={colors.key} />
      <directionalLight position={[-2.6, 2.6, -2.8]} intensity={dark ? 1.2 : 0.7} color={colors.rim} />
      <directionalLight position={[-3, 0.8, 2]} intensity={0.2} color={colors.key} />
      <Suspense fallback={null}>
        <BodyModel theme={theme} onBounds={setBounds} />
        <Kick />
        <ContactShadows position={[0, 0.001, 0]} scale={2.4} blur={2.4} far={1.2} opacity={dark ? 0.6 : 0.35} frames={1} />
      </Suspense>
      <OrbitControls
        makeDefault
        target={HOME_TARGET}
        enablePan={false}
        enableDamping={false}
        minDistance={1.1}
        maxDistance={6}
        minPolarAngle={0.35}
        maxPolarAngle={1.95}
        rotateSpeed={0.8}
      />
      <CameraRig bounds={bounds} />
    </Canvas>
  )
}
