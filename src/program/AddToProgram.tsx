import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Dialog from '../components/Dialog'
import Icon from '../components/Icon'
import { weekdays } from '../lib/week'
import { usePrograms } from '../store/programs'

/** Button plus day chooser on the exercise page. Creates a first program when there is none. */
export default function AddToProgram({ exId }: { exId: string }) {
  const { t, i18n } = useTranslation()
  const { programs, activeId, setActive, create, addItem, removeExercise } = usePrograms()
  const [open, setOpen] = useState(false)
  const program = programs.find((p) => p.id === activeId) ?? programs[0]
  const days = weekdays(i18n.language, 'long')

  return (
    <>
      <button
        className="tap inline-flex items-center gap-2 rounded-full bg-accent px-6 font-medium text-accent-ink"
        onClick={() => setOpen(true)}
      >
        <Icon name="plus" className="size-5" />
        {t('prog.addTo')}
      </button>
      {open && (
        <Dialog title={t('prog.whichDay')} onClose={() => setOpen(false)}>
          <div className="min-h-0 overflow-y-auto px-5 pb-5">
            {programs.length > 1 && (
              <label className="mb-3 block text-sm text-muted">
                {t('prog.program')}
                <select
                  value={program?.id}
                  onChange={(e) => setActive(e.target.value)}
                  className="tap mt-1 w-full rounded-[var(--radius-s)] border border-line bg-surface-2 select pl-3 text-base text-ink"
                >
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name || t('prog.untitled')}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <ul className="divide-y divide-line border-y border-line">
              {days.map((d, i) => {
                const day = program?.days[i]
                const on = !!day?.items.some((it) => it.exId === exId)
                return (
                  <li key={d}>
                    <button
                      className="flex min-h-14 w-full items-center gap-3 py-2 text-left"
                      aria-pressed={on}
                      onClick={() => (on && program ? removeExercise(program.id, i, exId) : addItem(program?.id ?? create(t('prog.defaultName')), i, exId))}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{d}</span>
                        <span className="block text-sm text-muted">
                          {day?.rest ? t('prog.restDay') : [day?.name, t('ex.count', { count: day?.items.length ?? 0 })].filter(Boolean).join(', ')}
                        </span>
                      </span>
                      <span aria-live="polite" className={`flex items-center gap-1.5 text-sm ${on ? 'text-accent' : 'text-muted'}`}>
                        {on && t('prog.added')}
                        <Icon name={on ? 'check' : 'plus'} className="size-5" />
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </Dialog>
      )}
    </>
  )
}
