import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from '../components/Icon'
import { RIR_MAX, cleanRir, rirText } from '../lib/stimulus'
import { fromKg, parseAmount, plain, toKg } from '../lib/weight'
import type { LogSet } from '../store/logs'
import { useSettings } from '../store/settings'

interface FieldProps {
  label: string
  value: number | null
  hint: number | null
  decimals?: boolean
  onChange: (v: number | null) => void
}

function NumberField({ label, value, hint, decimals = false, onChange }: FieldProps) {
  const { i18n } = useTranslation()
  // While typing, keep the raw text so "62," is not rewritten.
  const [draft, setDraft] = useState<string | null>(null)
  const show = (x: number | null) => (x === null ? '' : plain(x, i18n.language))
  return (
    <input
      type="text"
      inputMode={decimals ? 'decimal' : 'numeric'}
      enterKeyHint="done"
      autoComplete="off"
      aria-label={label}
      value={draft ?? show(value)}
      placeholder={show(hint) || '–'}
      onFocus={(e) => {
        setDraft(show(value))
        e.target.select()
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      onChange={(e) => {
        const v = parseAmount(e.target.value, decimals)
        if (v === undefined) return
        setDraft(e.target.value)
        onChange(v)
      }}
      className="tap w-full min-w-0 rounded-[var(--radius-s)] border border-line bg-surface-2 px-2 text-center text-lg font-semibold text-ink tabular-nums placeholder:font-normal placeholder:text-muted"
    />
  )
}

interface Props {
  n: number
  exercise: string
  set: LogSet
  hint: { kg: number | null; reps: number }
  onChange: (patch: Partial<LogSet>) => void
  onToggle: () => void
}

export const setGrid = 'grid grid-cols-[1.25rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_3.25rem] items-center gap-2'

export default function SetRow({ n, exercise, set, hint, onChange, onToggle }: Props) {
  const { t } = useTranslation()
  const unit = useSettings((s) => s.unit)
  const box = useRef<HTMLButtonElement>(null)
  const label = (what: string) => t('log.field', { name: exercise, n, what })
  const shown = (kg: number | null) => (kg === null ? null : fromKg(kg, unit))
  return (
    <li className={setGrid}>
      <span className="text-center text-muted tabular-nums">{n}</span>
      <NumberField label={label(t('log.weight'))} decimals value={shown(set.kg)} hint={shown(hint.kg)} onChange={(v) => onChange({ kg: v === null ? null : toKg(v, unit) })} />
      <NumberField label={label(t('log.reps'))} value={set.reps} hint={hint.reps} onChange={(reps) => onChange({ reps })} />
      <select
        aria-label={label('RIR')}
        value={set.rir ?? ''}
        onChange={(e) => onChange({ rir: e.target.value === '' ? null : cleanRir(Number(e.target.value)) })}
        className={`tap w-full min-w-0 appearance-none rounded-[var(--radius-s)] border border-line bg-surface-2 text-center text-lg font-semibold [text-align-last:center] ${set.rir == null ? 'text-muted' : 'text-ink'}`}
      >
        <option value="">–</option>
        {Array.from({ length: RIR_MAX + 1 }, (_, i) => (
          <option key={i} value={i}>
            {rirText(i)}
          </option>
        ))}
      </select>
      <button
        ref={box}
        role="checkbox"
        aria-checked={set.done}
        aria-label={label(t('log.done'))}
        onClick={() => {
          // Safari leaves the keyboard open when a button is tapped.
          ;(document.activeElement as HTMLElement | null)?.blur()
          box.current?.focus()
          onToggle()
        }}
        className={`tap grid w-full place-items-center rounded-[var(--radius-s)] ${set.done ? 'bg-accent text-accent-ink' : 'border border-line text-muted'}`}
      >
        <Icon name="check" />
      </button>
    </li>
  )
}
