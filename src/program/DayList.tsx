import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EXERCISE_BY_ID } from '../lib/data'
import { exerciseName } from '../lib/exercises'
import { usePrograms, type Item } from '../store/programs'
import ItemRow from './ItemRow'

const UNDO_MS = 6000

interface Drag {
  uid: string
  from: number
  to: number
  dy: number
  startY: number
  tops: number[]
  heights: number[]
}

/** A day's exercises. Drag the handle to reorder, or focus it and use the arrow keys. */
export default function DayList({ programId, day, items }: { programId: string; day: number; items: Item[] }) {
  const updateItem = usePrograms((s) => s.updateItem)
  const removeItem = usePrograms((s) => s.removeItem)
  const moveItem = usePrograms((s) => s.moveItem)
  const addItem = usePrograms((s) => s.addItem)
  const { t } = useTranslation()
  const [removed, setRemoved] = useState<{ item: Item; at: number } | null>(null)

  useEffect(() => {
    if (!removed) return
    const timer = window.setTimeout(() => setRemoved(null), UNDO_MS)
    return () => window.clearTimeout(timer)
  }, [removed])

  const remove = (item: Item, at: number) => {
    removeItem(programId, day, item.uid)
    setRemoved({ item, at })
  }
  const undo = () => {
    if (!removed) return
    addItem(programId, day, removed.item.exId, removed.item)
    moveItem(programId, day, items.length, removed.at)
    setRemoved(null)
  }
  const list = useRef<HTMLUListElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)

  const start = (e: React.PointerEvent, uid: string, from: number) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ uid, from, to: from, dy: 0, startY: e.clientY, tops: [], heights: [] })
    // Open rows collapse first, so measure after that render.
    requestAnimationFrame(() => {
      const rows = [...(list.current?.children ?? [])] as HTMLElement[]
      setDrag((d) => d && { ...d, tops: rows.map((r) => r.offsetTop), heights: rows.map((r) => r.offsetHeight) })
    })
  }
  const move = (e: React.PointerEvent) => {
    const y = e.clientY
    setDrag((d) => {
      if (!d || !d.tops.length) return d
      const dy = y - d.startY
      const mid = d.tops[d.from] + dy + d.heights[d.from] / 2
      let to = 0
      for (let i = 0; i < d.tops.length; i++) if (i !== d.from && mid > d.tops[i] + d.heights[i] / 2) to++
      return { ...d, dy, to }
    })
  }
  const end = (commit: boolean) => {
    if (drag && commit && drag.to !== drag.from) moveItem(programId, day, drag.from, drag.to)
    setDrag(null)
  }
  const shift = (i: number) => {
    if (!drag) return undefined
    if (i === drag.from) return `translateY(${drag.dy}px)`
    const h = drag.heights[drag.from] ?? 0
    if (i > drag.from && i <= drag.to) return `translateY(${-h}px)`
    if (i < drag.from && i >= drag.to) return `translateY(${h}px)`
    return undefined
  }

  return (
    <>
      {items.length === 0 && <p className="py-4 text-muted">{t('prog.dayEmpty')}</p>}
      {items.length > 0 && (
        <ul ref={list} className="relative divide-y divide-line border-y border-line">
          {items.map((it, i) => (
            <li
              key={it.uid}
              style={{ transform: shift(i) }}
              className={drag?.uid === it.uid ? 'relative z-10 bg-surface-2 shadow-[var(--shadow)]' : drag ? 'transition-transform duration-150' : ''}
            >
              <ItemRow
                item={it}
                collapsed={!!drag}
                onChange={(patch) => updateItem(programId, day, it.uid, patch)}
                onRemove={() => remove(it, i)}
                handle={{
                  onPointerDown: (e) => start(e, it.uid, i),
                  onPointerMove: move,
                  onPointerUp: () => end(true),
                  onPointerCancel: () => end(false),
                  onKeyDown: (e) => {
                    const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1
                    if (to < 0 || to >= items.length) return
                    e.preventDefault()
                    moveItem(programId, day, i, to)
                  },
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {removed && (
        <div role="status" className="mt-3 flex items-center justify-between gap-3 rounded-[var(--radius-m)] bg-surface-2 pl-4">
          <span className="min-w-0 truncate">{t('prog.removed', { name: exerciseName(EXERCISE_BY_ID[removed.item.exId]) })}</span>
          <button className="tap shrink-0 px-4 font-medium text-accent" onClick={undo}>
            {t('prog.undo')}
          </button>
        </div>
      )}
    </>
  )
}
