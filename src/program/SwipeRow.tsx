import { useRef, type ReactNode } from 'react'
import Icon from '../components/Icon'

const START = 10
const OUT_MS = 180

interface Swipe {
  id: number
  x: number
  y: number
  dx: number
  on: boolean
}

/** Swipe left to delete. Moves the elements directly, so a drag never re-renders the list. */
export default function SwipeRow({ label, onDelete, children }: { label: string; onDelete: () => void; children: ReactNode }) {
  const front = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLDivElement>(null)
  const swipe = useRef<Swipe | null>(null)
  const swiped = useRef(false)

  const place = (dx: number, animate: boolean) => {
    if (!front.current || !back.current) return
    front.current.style.transition = animate ? `transform ${OUT_MS}ms var(--ease)` : 'none'
    back.current.style.transition = animate ? `width ${OUT_MS}ms var(--ease)` : 'none'
    front.current.style.transform = dx ? `translateX(${dx}px)` : ''
    back.current.style.width = `${-dx}px`
  }
  const needed = () => Math.min(140, (front.current?.offsetWidth ?? 360) * 0.35)

  const finish = (commit: boolean) => {
    const s = swipe.current
    swipe.current = null
    if (!s?.on) return
    if (commit && -s.dx >= needed()) {
      place(-(front.current?.offsetWidth ?? 360), true)
      window.setTimeout(onDelete, OUT_MS)
    } else place(0, true)
  }

  return (
    <div
      className="relative touch-pan-y overflow-x-clip"
      onPointerDown={(e) => {
        swiped.current = false
        // The drag handle, steppers and fields keep their own gestures.
        const own = (e.target as HTMLElement).closest('[data-no-swipe], input')
        swipe.current = own || e.button !== 0 || !e.isPrimary ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, on: false }
      }}
      onPointerMove={(e) => {
        const s = swipe.current
        if (!s || s.id !== e.pointerId) return
        const dx = e.clientX - s.x
        const dy = Math.abs(e.clientY - s.y)
        if (!s.on) {
          if (dy > START && dy > Math.abs(dx)) swipe.current = null
          if (dx > -START || dy > -dx) return
          s.on = swiped.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
        }
        s.dx = Math.min(0, dx)
        place(s.dx, false)
        if (back.current) back.current.style.opacity = -s.dx >= needed() ? '1' : '0.7'
      }}
      onPointerUp={() => finish(true)}
      onPointerCancel={() => finish(false)}
      onClickCapture={(e) => {
        // Letting go after a swipe must not also open the row.
        if (!swiped.current) return
        swiped.current = false
        e.preventDefault()
        e.stopPropagation()
      }}
    >
      <div ref={front}>{children}</div>
      <div
        ref={back}
        className="absolute inset-y-0 right-0 flex w-0 items-center justify-end gap-2 overflow-hidden bg-danger font-medium whitespace-nowrap text-danger-ink"
        aria-hidden
      >
        <Icon name="trash" className="size-5 shrink-0" />
        <span className="pr-4">{label}</span>
      </div>
    </div>
  )
}
