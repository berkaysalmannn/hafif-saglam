import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from '../components/Icon'
import BodyAtlas from '../components/BodyAtlas'
import { MuscleDots } from '../components/exerciseParts'
import { EXERCISE_BY_ID } from '../lib/data'
import { exerciseName } from '../lib/exercises'
import { RIR_DEFAULT, RIR_MAX, rirText } from '../lib/stimulus'
import { clock } from '../lib/week'
import type { Item } from '../store/programs'
import { useSettings } from '../store/settings'
import { useUi } from '../store/ui'
import SwipeRow from './SwipeRow'

interface StepperProps {
  label: string
  value: number
  text?: string
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
}

function Stepper({ label, value, text, min, max, step = 1, onChange }: StepperProps) {
  const { t } = useTranslation()
  const btn = 'tap grid place-items-center disabled:opacity-35'
  return (
    <div role="group" aria-label={label}>
      <span className="text-sm text-muted">{label}</span>
      <div className="mt-1 flex items-center justify-between rounded-[var(--radius-s)] border border-line bg-surface-2">
        <button className={btn} disabled={value <= min} aria-label={t('prog.less', { what: label })} onClick={() => onChange(Math.max(min, value - step))}>
          <Icon name="minus" className="size-5" />
        </button>
        <output className="font-semibold tabular-nums">{text ?? value}</output>
        <button className={btn} disabled={value >= max} aria-label={t('prog.more', { what: label })} onClick={() => onChange(Math.min(max, value + step))}>
          <Icon name="plus" className="size-5" />
        </button>
      </div>
    </div>
  )
}

interface Props {
  item: Item
  onChange: (patch: Partial<Item>) => void
  onRemove: () => void
  /** Pointer and keyboard props for the drag handle. */
  handle: React.ButtonHTMLAttributes<HTMLButtonElement>
  collapsed: boolean
}

export default function ItemRow({ item, onChange, onRemove, handle, collapsed }: Props) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const theme = useSettings((s) => s.theme)
  const openExercise = useUi((s) => s.openExercise)
  const ex = EXERCISE_BY_ID[item.exId]
  if (!ex) return null
  const name = exerciseName(ex)
  const reps = item.repMin === item.repMax ? `${item.repMin}` : `${item.repMin}-${item.repMax}`
  const rir = item.rir ?? RIR_DEFAULT
  const shown = open && !collapsed

  return (
    <SwipeRow label={t('prog.removeItem')} onDelete={onRemove}>
      <div className="flex items-center">
        <button
          {...handle}
          data-no-swipe
          className="tap -ml-3 grid shrink-0 cursor-grab touch-none place-items-center rounded-full text-muted active:cursor-grabbing"
          aria-label={t('prog.move', { name })}
        >
          <Icon name="grip" className="size-5" />
        </button>
        <button className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2.5 text-left" aria-expanded={shown} onClick={() => setOpen(!open)}>
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{name}</span>
            <span className="block text-muted tabular-nums">
              {t('prog.summary', { sets: item.sets, reps })}
              <span className="ml-3">RIR {rirText(rir)}</span>
              <span className="ml-3">{t('prog.restShort', { time: clock(item.restSec) })}</span>
            </span>
            {item.note && !shown && <span className="block truncate text-sm text-muted">{item.note}</span>}
          </span>
          <Icon name="down" className={`size-5 shrink-0 text-muted transition-transform ${shown ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {shown && (
        <div className="pb-5">
          <div className="mx-auto grid max-w-sm grid-cols-2 gap-2 rounded-[var(--radius-m)] bg-bg p-3">
            {(['front', 'back'] as const).map((v) => (
              <figure key={v}>
                <BodyAtlas view={v} size="sm" scores={ex.m} theme={theme} label={t(`map.${v}`)} />
                <figcaption className="mt-1 text-center text-sm text-muted">{t(`map.${v}`)}</figcaption>
              </figure>
            ))}
          </div>
          <div className="mt-3">
            <MuscleDots e={ex} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Stepper label={t('prog.sets')} value={item.sets} min={1} max={20} onChange={(sets) => onChange({ sets })} />
            <Stepper label={t('prog.rest')} value={item.restSec} text={clock(item.restSec)} min={0} max={600} step={15} onChange={(restSec) => onChange({ restSec })} />
            <Stepper label={t('prog.repMin')} value={item.repMin} min={1} max={100} onChange={(repMin) => onChange({ repMin, repMax: Math.max(repMin, item.repMax) })} />
            <Stepper label={t('prog.repMax')} value={item.repMax} min={1} max={100} onChange={(repMax) => onChange({ repMax, repMin: Math.min(repMax, item.repMin) })} />
            <Stepper label="RIR" value={rir} text={rirText(rir)} min={0} max={RIR_MAX} onChange={(v) => onChange({ rir: v })} />
            <p className="self-end text-sm text-muted">{t('prog.rirNote')}</p>
          </div>
          <label className="mt-3 block text-sm text-muted">
            {t('prog.note')}
            <input
              value={item.note}
              maxLength={200}
              onChange={(e) => onChange({ note: e.target.value })}
              placeholder={t('prog.notePlaceholder')}
              className="tap mt-1 w-full rounded-[var(--radius-s)] border border-line bg-surface-2 px-3 text-base text-ink placeholder:text-muted"
            />
          </label>
          <div className="mt-2 -ml-3 flex flex-wrap">
            <button className="tap px-3 font-medium text-accent" onClick={() => openExercise(ex.id)}>
              {t('prog.howTo')}
            </button>
            <button className="tap px-3 font-medium text-ink" onClick={onRemove}>
              {t('prog.removeItem')}
            </button>
          </div>
        </div>
      )}
    </SwipeRow>
  )
}
