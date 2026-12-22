import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Dialog, { Confirm } from '../components/Dialog'
import Icon from '../components/Icon'
import { pickFile, readBackup } from '../lib/backup'
import { exportProgram } from '../lib/exportPdf'
import { weekdays } from '../lib/week'
import DayList from '../program/DayList'
import ExercisePicker from '../program/ExercisePicker'
import TemplateList from '../program/TemplateList'
import WeekVolume from '../program/WeekVolume'
import { usePrograms, type Item } from '../store/programs'
import { useUi } from '../store/ui'
import StartRow from '../workout/StartRow'

const field =
  'rounded-[var(--radius-s)] border border-transparent bg-transparent text-ink placeholder:text-muted hover:border-line focus:border-line focus:bg-surface-2'

export default function ProgramScreen() {
  const { t, i18n } = useTranslation()
  const { programs, activeId, setActive, create, duplicate, remove, rename, updateDay, addItem, removeExercise, addAll } = usePrograms()
  const day = useUi((s) => s.programDay)
  const setDay = useUi((s) => s.setProgramDay)
  const [picking, setPicking] = useState(false)
  // Exercises taken off in the open picker, so a mistaken tap gives their sets and notes back.
  const undone = useRef<Record<string, Item>>({})
  const [deleting, setDeleting] = useState(false)
  const [adding, setAdding] = useState(false)
  const [message, setMessage] = useState('')
  const program = programs.find((p) => p.id === activeId) ?? programs[0]

  const importFile = async () => {
    const file = await pickFile()
    if (!file) return
    try {
      const { programs: list } = await readBackup(file)
      addAll(list)
      setMessage(t('prog.imported', { count: list.length }))
    } catch {
      setMessage(t('prog.importFailed'))
    }
  }

  const action = 'tap rounded-full px-3 font-medium text-accent'
  const status = (
    <p role="status" className={message ? 'my-2 text-muted' : 'sr-only'}>
      {message}
    </p>
  )

  if (!program) {
    return (
      <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-xl px-4 pt-8 pb-12 sm:px-6">
        <h1 className="display text-[2.5rem]">{t('tabs.program')}</h1>
        <p className="mt-4 text-muted">{t('prog.empty')}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <button className="tap rounded-full bg-accent px-6 font-medium text-accent-ink" onClick={() => create(t('prog.defaultName'))}>
            {t('prog.create')}
          </button>
          <button className="tap rounded-full border border-line px-6" onClick={importFile}>
            {t('prog.import')}
          </button>
        </div>
        {status}
        <h2 className="mt-10 text-lg font-semibold">{t('tpl.title')}</h2>
        <p className="mt-1 mb-4 text-muted">{t('tpl.note')}</p>
        <TemplateList />
        <StartRow />
      </div>
      </div>
    )
  }

  const name = program.name || t('prog.untitled')
  const short = weekdays(i18n.language, 'short')
  const long = weekdays(i18n.language, 'long')
  const d = program.days[day]

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl px-4 pt-6 pb-12 sm:px-6">
        <header>
          <h1 className="sr-only">{t('tabs.program')}</h1>
          <input
            value={program.name}
            maxLength={80}
            aria-label={t('prog.name')}
            onChange={(e) => rename(program.id, e.target.value)}
            placeholder={t('prog.untitled')}
            className={`display ${field} -ml-2 w-full px-2 py-1 text-[2.4rem]`}
          />
          {programs.length > 1 && (
            <label className="mt-2 block max-w-md text-sm text-muted">
              {t('prog.switch')}
              <select
                value={program.id}
                onChange={(e) => setActive(e.target.value)}
                className="tap select mt-1 w-full rounded-[var(--radius-s)] border border-line bg-surface-2 pl-3 text-base text-ink"
              >
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name || t('prog.untitled')}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="mt-1 -ml-3 flex flex-wrap">
            <button className={action} onClick={() => setAdding(true)}>
              {t('prog.new')}
            </button>
            <button className={action} onClick={() => duplicate(program.id, t('prog.copyName', { name }).slice(0, 80))}>
              {t('prog.copy')}
            </button>
            <button className={action} onClick={() => exportProgram(program, name).catch(() => setMessage(t('prog.exportFailed')))}>
              {t('prog.export')}
            </button>
            <button className={action} onClick={importFile}>
              {t('prog.import')}
            </button>
            <button className={action} onClick={() => setDeleting(true)}>
              {t('prog.delete')}
            </button>
          </div>
          {status}
        </header>

        <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
          <section aria-label={long[day]}>
            <div role="group" aria-label={t('prog.days')} className="grid grid-cols-7 gap-1">
              {program.days.map((x, i) => (
                <button
                  key={i}
                  aria-pressed={i === day}
                  aria-label={`${long[i]}, ${x.rest ? t('prog.restDay') : t('ex.count', { count: x.items.length })}`}
                  onClick={() => setDay(i)}
                  className={`flex min-h-14 min-w-0 flex-col items-center justify-center rounded-[var(--radius-s)] ${i === day ? 'bg-accent text-accent-ink' : 'bg-surface-2'}`}
                >
                  <span className="text-sm font-medium">{short[i]}</span>
                  <span className={`text-sm tabular-nums ${i === day ? '' : 'text-muted'}`}>{x.rest || !x.items.length ? '–' : x.items.length}</span>
                </button>
              ))}
            </div>

            <div className="mt-5 flex items-center gap-3">
              <input
                value={d.name}
                maxLength={60}
                aria-label={t('prog.dayName')}
                onChange={(e) => updateDay(program.id, day, { name: e.target.value })}
                placeholder={long[day]}
                className={`tap ${field} -ml-2 min-w-0 flex-1 px-2 text-xl font-semibold`}
              />
              <label className="tap flex shrink-0 cursor-pointer items-center gap-2 text-muted">
                <input
                  type="checkbox"
                  checked={d.rest}
                  onChange={(e) => updateDay(program.id, day, { rest: e.target.checked })}
                  className="size-5 accent-[var(--accent)]"
                />
                {t('prog.restDay')}
              </label>
            </div>

            <StartRow day={!d.rest && d.items.length ? d : undefined} name={d.name || long[day]} />

            {d.rest ? (
              <p className="py-6 text-muted">{t('prog.restBody')}</p>
            ) : (
              <>
                {d.items.length === 0 ? (
                  <p className="py-4 text-muted">{t('prog.dayEmpty')}</p>
                ) : (
                  <div className="mt-2">
                    <DayList key={`${program.id}-${day}`} programId={program.id} day={day} items={d.items} />
                  </div>
                )}
                <button
                  className="tap mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-accent-soft px-6 font-medium text-accent"
                  onClick={() => {
                    undone.current = {}
                    setPicking(true)
                  }}
                >
                  <Icon name="plus" className="size-5" />
                  {t('prog.addExercise')}
                </button>
              </>
            )}
          </section>
          <WeekVolume program={program} />
        </div>
      </div>

      {picking && (
        <ExercisePicker
          title={t('prog.addToDay', { day: weekdays(i18n.language, 'long', false)[day] })}
          selected={d.items.map((it) => it.exId)}
          onToggle={(id, on) => {
            if (on) return addItem(program.id, day, id, undone.current[id])
            const old = d.items.find((it) => it.exId === id)
            if (old) undone.current[id] = old
            removeExercise(program.id, day, id)
          }}
          onClose={() => setPicking(false)}
        />
      )}
      {adding && (
        <Dialog title={t('prog.newTitle')} onClose={() => setAdding(false)}>
          <div className="overflow-y-auto px-5 pb-5">
            <button
              className="tap mb-5 w-full rounded-full bg-accent px-6 font-medium text-accent-ink"
              onClick={() => {
                create(t('prog.defaultName'))
                setAdding(false)
              }}
            >
              {t('prog.blank')}
            </button>
            <h3 className="mb-3 font-semibold">{t('tpl.title')}</h3>
            <TemplateList onPicked={() => setAdding(false)} />
          </div>
        </Dialog>
      )}
      {deleting && (
        <Confirm
          title={t('prog.deleteTitle')}
          body={t('prog.deleteBody', { name })}
          action={t('prog.delete')}
          onYes={() => remove(program.id)}
          onClose={() => setDeleting(false)}
        />
      )}
    </div>
  )
}
