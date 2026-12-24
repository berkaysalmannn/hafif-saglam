import { useEffect, useMemo, useRef, useState } from 'react'
import { MUSCLES } from '../lib/muscles'
import { LEVEL_VAR, cssVar, muscleLevel, type Level } from '../lib/muscleColor'

export type AtlasView = 'front' | 'back'
type Size = 'lg' | 'sm'

/**
 * 'lg' upgrades to the 4K plate (2160x4320) on sharp, large screens with enough memory.
 * Phones keep the 1200x2400 plate: it already covers their pixels, and the 4K one can
 * run past a mobile browser's canvas memory, which would leave the body blank.
 */
function resolveSize(size: Size): string {
  if (size !== 'lg' || typeof window === 'undefined') return size
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8
  if (Math.min(window.innerWidth, window.innerHeight) < 700) return size
  return window.devicePixelRatio * window.innerHeight >= 1800 && mem >= 4 ? 'xl' : 'lg'
}

/**
 * Pre-rendered anatomy images (see src/render/renderMaps.ts). Each view has a
 * shaded image and an id map: R = visible muscle (1-based index in MUSCLES),
 * G = deep muscle lying under it. Recolouring only touches a muscle's pixels.
 */
interface Atlas {
  w: number
  h: number
  base: Uint8ClampedArray
  surface: Uint8Array
  pixels: Map<number, Int32Array>
  deepPixels: Map<number, Int32Array>
}

const INDEX: Record<string, number> = Object.fromEntries(MUSCLES.map((m, i) => [m.id, i + 1]))
/** Deep muscles that only show through certain muscles; on others they would look like that muscle working. */
const SHOWS_THROUGH: Record<number, Set<number>> = {
  [INDEX.deep_core]: new Set([INDEX.abs, INDEX.obliques]),
  [INDEX.rhomboids]: new Set([INDEX.mid_traps, INDEX.lower_traps, INDEX.lats]),
  [INDEX.rotator_cuff]: new Set([INDEX.rear_delts, INDEX.mid_traps, INDEX.lower_traps, INDEX.lats, INDEX.teres_major]),
}
const cache = new Map<string, Promise<Atlas>>()

async function bitmap(name: string): Promise<ImageBitmap | HTMLImageElement> {
  const url = `${import.meta.env.BASE_URL}maps/${name}`
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`${name}: ${res.status}`)
    return await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  } catch {
    // Some mobile browsers refuse the options above or the request itself; a plain image still works
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  }
}

function pixelsOf(bm: ImageBitmap | HTMLImageElement) {
  const c = document.createElement('canvas')
  c.width = bm.width
  c.height = bm.height
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(bm, 0, 0)
  return ctx.getImageData(0, 0, bm.width, bm.height).data
}

function group(values: Uint8Array): Map<number, Int32Array> {
  const count = new Map<number, number>()
  for (const v of values) if (v) count.set(v, (count.get(v) ?? 0) + 1)
  const out = new Map<number, Int32Array>()
  const fill = new Map<number, number>()
  for (const [v, n] of count) {
    out.set(v, new Int32Array(n))
    fill.set(v, 0)
  }
  for (let i = 0; i < values.length; i++) {
    const v = values[i]
    if (!v) continue
    const k = fill.get(v)!
    out.get(v)![k] = i
    fill.set(v, k + 1)
  }
  return out
}

/** Falls back to a smaller plate when a device cannot handle the larger one. */
function loadAtlas(view: AtlasView, size: Size): Promise<Atlas> {
  const first = resolveSize(size)
  const sizes = ['xl', 'lg', 'sm']
  return sizes.slice(sizes.indexOf(first) + 1).reduce((p, s) => p.catch(() => loadPlate(view, s)), loadPlate(view, first))
}

function loadPlate(view: AtlasView, size: string): Promise<Atlas> {
  const key = `${view}-${size}`
  let p = cache.get(key)
  if (!p) {
    p = Promise.all([bitmap(`${key}.webp`), bitmap(`${key}-id.png`)]).then(([img, ids]) => {
      const base = pixelsOf(img)
      const idPx = pixelsOf(ids)
      const n = img.width * img.height
      const surface = new Uint8Array(n)
      const deep = new Uint8Array(n)
      for (let i = 0; i < n; i++) {
        surface[i] = idPx[i * 4]
        const d = idPx[i * 4 + 1]
        deep[i] = SHOWS_THROUGH[d] && !SHOWS_THROUGH[d].has(surface[i]) ? 0 : d
      }
      return { w: img.width, h: img.height, base, surface, pixels: group(surface), deepPixels: group(deep) }
    })
    p.catch(() => cache.delete(key))
    cache.set(key, p)
  }
  return p
}

/** Resolve any CSS colour (incl. variables) to RGB. */
function rgb(color: string): [number, number, number] {
  const ctx = document.createElement('canvas').getContext('2d')!
  ctx.fillStyle = color
  const hex = ctx.fillStyle
  if (hex.startsWith('#')) return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
  const m = hex.match(/\d+(\.\d+)?/g) ?? ['0', '0', '0']
  return [Number(m[0]), Number(m[1]), Number(m[2])]
}

function tint(out: Uint8ClampedArray, base: Uint8ClampedArray, idx: Int32Array, c: [number, number, number], amount: number) {
  for (let k = 0; k < idx.length; k++) {
    const o = idx[k] * 4
    if (base[o + 3] === 0) continue
    const lum = (base[o] * 0.3 + base[o + 1] * 0.59 + base[o + 2] * 0.11) / 255
    // Keep high-contrast fibre & crevice shading while keeping active colours vivid.
    const shade = 0.18 + lum * 1.28
    const spec = Math.max(0, lum - 0.74) * 1.35
    for (let ch = 0; ch < 3; ch++) {
      const v = Math.min(255, c[ch] * shade + 255 * spec)
      out[o + ch] = out[o + ch] + (v - out[o + ch]) * amount
    }
  }
}

/**
 * Draws a large plate at the screen's real resolution. Browsers shrink an oversized canvas with a
 * cheap filter, which leaves jagged lines, so halve it step by step first.
 */
function drawSmooth(el: HTMLCanvasElement, src: HTMLCanvasElement, width: number) {
  const w = Math.min(src.width, Math.max(1, Math.round(width * window.devicePixelRatio)))
  const h = Math.round((w * src.height) / src.width)
  let from = src
  while (from.width / 2 >= w) {
    const half = document.createElement('canvas')
    half.width = from.width >> 1
    half.height = from.height >> 1
    half.getContext('2d')!.drawImage(from, 0, 0, half.width, half.height)
    from = half
  }
  el.width = w
  el.height = h
  const ctx = el.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(from, 0, 0, w, h)
}

interface Props {
  view: AtlasView
  size?: Size
  /** Exercise scores (1-10), coloured with the shared level rule. */
  scores?: Record<string, number>
  /** Explicit levels per muscle (e.g. weekly volume). */
  levels?: Record<string, Level>
  /** Selected muscle, drawn red. */
  selected?: string | null
  onSelect?: (id: string) => void
  /** Theme name, only used to recolour when it changes. */
  theme?: string
  label: string
  className?: string
}

export default function BodyAtlas({ view, size = 'lg', scores, levels, selected, onSelect, theme, label, className = '' }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const glowCanvas = useRef<HTMLCanvasElement>(null)
  const [atlas, setAtlas] = useState<Atlas | null>(null)
  const [failed, setFailed] = useState(false)
  const [hover, setHover] = useState(0)
  /** The highlight comes from a finger: it has to show around the fingertip, so it is stronger than a mouse hover. */
  const [pressed, setPressed] = useState(false)
  const [hasGlow, setHasGlow] = useState(false)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    // Layout width, so the flip transform does not trigger redraws.
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    let live = true
    loadAtlas(view, size).then(
      (a) => live && setAtlas(a),
      () => live && setFailed(true),
    )
    return () => {
      live = false
    }
  }, [view, size])

  const resolved = useMemo(() => {
    const out: Record<string, Level> = { ...levels }
    if (scores) for (const [id, s] of Object.entries(scores)) out[id] = muscleLevel(s)
    if (selected) out[selected] = 'high'
    return out
  }, [scores, levels, selected])

  useEffect(() => {
    const el = canvas.current
    if (!atlas || !el || !width) return
    const img = new ImageData(new Uint8ClampedArray(atlas.base), atlas.w, atlas.h)
    const colors: Partial<Record<Level, [number, number, number]>> = {}
    const colorOf = (l: Level) => (colors[l] ??= rgb(cssVar(LEVEL_VAR[l])))
    for (const [id, level] of Object.entries(resolved)) {
      if (level === 'none' || !INDEX[id]) continue
      const surface = atlas.pixels.get(INDEX[id])
      if (surface) tint(img.data, atlas.base, surface, colorOf(level), 0.92)
      // Deep muscles show through what covers them.
      const deep = atlas.deepPixels.get(INDEX[id])
      if (deep && MUSCLES[INDEX[id] - 1].deep) {
        // A muscle that is itself working keeps its own colour.
        const free = id === selected ? deep : deep.filter((i) => (resolved[MUSCLES[atlas.surface[i] - 1]?.id] ?? 'none') === 'none')
        tint(img.data, atlas.base, free, colorOf(level), 0.6)
      }
    }
    if (hover && onSelect) {
      const idx = atlas.pixels.get(hover)
      if (idx && pressed) tint(img.data, atlas.base, idx, colorOf('high'), 0.8)
      else if (idx) tint(img.data, img.data.slice(), idx, rgb(cssVar('--accent')), 0.35)
    }
    const full = document.createElement('canvas')
    full.width = atlas.w
    full.height = atlas.h
    full.getContext('2d')!.putImageData(img, 0, 0)
    drawSmooth(el, full, width)
  }, [atlas, resolved, hover, pressed, onSelect, theme, width])

  // Draw a static pixel-accurate glow silhouette for the selected muscle once on selection;
  // CSS animates only opacity + transform on this overlay canvas for 60 fps on phones.
  useEffect(() => {
    const gl = glowCanvas.current
    if (!atlas || !gl) return
    const id = selected ? INDEX[selected] : 0
    const surfaceIdx = id ? atlas.pixels.get(id) : undefined
    const deepIdx = id && MUSCLES[id - 1].deep ? atlas.deepPixels.get(id) : undefined
    const activeIdx = surfaceIdx?.length ? surfaceIdx : deepIdx
    if (!activeIdx?.length) {
      const gctx = gl.getContext('2d')
      gctx?.clearRect(0, 0, gl.width, gl.height)
      setHasGlow(false)
      return
    }
    const scale = atlas.w > 600 ? 2 : 1
    const gw = Math.round(atlas.w / scale)
    const gh = Math.round(atlas.h / scale)
    gl.width = gw
    gl.height = gh

    const mask = document.createElement('canvas')
    mask.width = gw
    mask.height = gh
    const mctx = mask.getContext('2d')!
    const mImg = mctx.createImageData(gw, gh)
    const [r, g, b] = rgb(cssVar(LEVEL_VAR.high))
    const aVal = surfaceIdx?.length ? 220 : 165
    for (let k = 0; k < activeIdx.length; k++) {
      const p = activeIdx[k]
      const x = (p % atlas.w) / scale
      const y = ((p / atlas.w) | 0) / scale
      const o = (((y | 0) * gw) + (x | 0)) * 4
      mImg.data[o] = r
      mImg.data[o + 1] = g
      mImg.data[o + 2] = b
      mImg.data[o + 3] = aVal
    }
    mctx.putImageData(mImg, 0, 0)

    const gctx = gl.getContext('2d')!
    gctx.clearRect(0, 0, gw, gh)
    // Soft outer halo + tighter luminous bloom around the selected muscle.
    gctx.save()
    gctx.filter = `blur(${scale === 2 ? 12 : 7}px)`
    gctx.globalAlpha = 0.65
    gctx.drawImage(mask, 0, 0)
    gctx.filter = `blur(${scale === 2 ? 3 : 2}px)`
    gctx.globalAlpha = 0.35
    gctx.drawImage(mask, 0, 0)
    gctx.restore()
    setHasGlow(true)
  }, [atlas, selected, theme])

  const idAt = (e: React.PointerEvent | React.MouseEvent) => {
    const el = canvas.current
    if (!atlas || !el) return 0
    const r = el.getBoundingClientRect()
    const x = Math.floor(((e.clientX - r.left) / r.width) * atlas.w)
    const y = Math.floor(((e.clientY - r.top) / r.height) * atlas.h)
    if (x < 0 || y < 0 || x >= atlas.w || y >= atlas.h) return 0
    // Forgiving taps: look a few pixels around for the nearest muscle.
    const reach = Math.round(atlas.w / 120)
    for (let d = 0; d <= reach; d += Math.max(1, reach >> 1))
      for (const [dx, dy] of [[0, 0], [d, 0], [-d, 0], [0, d], [0, -d]]) {
        const xx = x + dx
        const yy = y + dy
        if (xx < 0 || yy < 0 || xx >= atlas.w || yy >= atlas.h) continue
        const v = atlas.surface[yy * atlas.w + xx]
        if (v) return v
      }
    return 0
  }

  return (
    <div className={`relative ${className}`} style={{ aspectRatio: '1 / 2' }}>
      {!atlas && !failed && <div className="skeleton absolute inset-[8%_22%] rounded-full bg-line/40" aria-hidden />}
      <canvas
        ref={canvas}
        role={onSelect ? 'img' : 'img'}
        aria-label={label}
        className={`block h-full w-full ${onSelect ? 'cursor-pointer' : ''} ${atlas ? '' : 'invisible'}`}
        onClick={
          onSelect
            ? (e) => {
                const v = idAt(e)
                if (v) onSelect(MUSCLES[v - 1].id)
              }
            : undefined
        }
        onPointerDown={
          onSelect
            ? (e) => {
                setPressed(e.pointerType !== 'mouse')
                setHover(idAt(e))
              }
            : undefined
        }
        onPointerMove={
          onSelect
            ? (e) => {
                // A moving finger is a swipe; recolouring under it would make the turn stutter
                if (e.pointerType !== 'mouse') return
                const v = idAt(e)
                if (v !== hover) setHover(v)
              }
            : undefined
        }
        onPointerUp={onSelect ? (e) => e.pointerType !== 'mouse' && setHover(0) : undefined}
        onPointerCancel={onSelect ? () => setHover(0) : undefined}
        onPointerLeave={onSelect ? () => setHover(0) : undefined}
      />
      <canvas
        ref={glowCanvas}
        key={selected ?? 'none'}
        aria-hidden
        className={`pointer-events-none absolute inset-0 block h-full w-full ${hasGlow ? 'muscle-glow' : 'invisible'}`}
      />
    </div>
  )
}
