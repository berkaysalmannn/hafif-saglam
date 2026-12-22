import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Confirm } from '../components/Dialog'
import Icon from '../components/Icon'
import { EXERCISE_BY_ID } from '../lib/data'
import { exerciseName } from '../lib/exercises'
import { RIR_DEFAULT, rirText } from '../lib/stimulus'
import { useNow } from '../lib/useNow'
import { clock } from '../lib/week'
import ExercisePicker from '../program/ExercisePicker'
import { MAX_SETS, countDone, countOpen, hintFor, lastSets, useLogs, type LogItem, type Workout } from '../store/logs'
import { useSettings } from '../store/settings'
import { useUi } from '../store/ui'
import SetRow, { setGrid } from './SetRow'
import { setsText } from './summary'

const link = 'tap rounded-full px-3 font-medium text-accent disabled:text-muted disabled:opacity-60'

function ExerciseBlock({ item }: { item: LogItem }) {
  const { t, i18n } = useTranslation()
  const { updateSet, toggleSet, addSet, removeSet, removeExercise } = useLogs.getState()
  const history = useLogs((s) => s.history)
  const unit = useSettings((s) => s.unit)
  const openExercise = useUi((s) => s.openExercise)
  const [removing, setRemoving] = useState(false)
  const ex = EXERCISE_BY_ID[item.exId]
  if (!ex) return null
  const name = exerciseName(ex)
  const last = lastSets(history, item.exId)
  const reps = item.repMin === item.repMax ? `${item.repMin}` : `${item.repMin}-${item.repMax}`
  const remove = () => removeExercise(item.uid)

  return (
    <section aria-label={name} className="border-t border-line py-5">
      <h2 className="text-xl font-semibold">{name}</h2>
      <p className="text-muted">
        {t('log.target', { reps })}, RIR {rirText(item.rir ?? RIR_DEFAULT)}
      </p>
      {last.length > 0 && <p className="text-muted">{t('log.last', { value: setsText(last, unit, i18n.language) })}</p>}

      <div className={`${setGrid} mt-3 text-center text-sm text-muted`} aria-hidden>
        <span />
        <span>{unit}</span>
        <span>{t('log.reps')}</span>
        <span>RIR</span>
        <span />
      </div>
      <ol className="mt-1 space-y-2">
        {item.sets.map((s, i) => (
          <SetRow
            key={i}
            n={i + 1}
            exercise={name}
            set={s}
            hint={hintFor(item, i, last)}
            onChange={(patch) => updateSet(item.uid, i, patch)}
            onToggle={() => toggleSet(item.uid, i)}
          />
        ))}
      </ol>
      <div className="mt-2 -ml-3 flex flex-wrap">
        <button className={link} disabled={item.sets.length >= MAX_SETS} onClick={() => addSet(item.uid)}>
          {t('log.addSet')}
        </button>
        <button className={link} disabled={item.sets.length < 2 || item.sets.at(-1)!.done} onClick={() => removeSet(item.uid)}>
          {t('log.removeSet')}
        </button>
        <button className={link} onClick={() => openExercise(item.exId)}>
          {t('prog.howTo')}
        </button>
        <button className={link} onClick={() => (item.sets.some((s) => s.done) ? setRemoving(true) : remove())}>
          {t('log.removeExercise')}
        </button>
      </div>
      {removing && (
        <Confirm title={t('log.removeTitle')} body={t('log.removeBody', { name })} action={t('log.removeExercise')} onYes={remove} onClose={() => setRemoving(false)} />
      )}
    </section>
  )
}

function Elapsed({ start }: { start: number }) {
  const now = useNow()
  return <span className="tabular-nums">{clock(Math.max(0, Math.floor((now - start) / 1000)))}</span>
}

export default function WorkoutScreen({ workout }: { workout: Workout }) {
  const { t } = useTranslation()
  const { addExercise, removeExercise, finish, discard } = useLogs.getState()
  const setView = useUi((s) => s.setProgramView)
  const [picking, setPicking] = useState(false)
  const [asking, setAsking] = useState<'finish' | 'discard' | null>(null)
  const done = countDone(workout)
  const open = countOpen(workout)

  const save = () => {
    finish()
    setView('history')
  }
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl px-4 pt-6 pb-12 sm:px-6">
        <header className="pb-5">
          <h1 className="display text-[2.4rem]">{workout.name || t('log.defaultName')}</h1>
          <p className="mt-1 flex gap-4 text-muted">
            <Elapsed start={workout.start} />
            <span>{t('log.progress', { done, total: done + open })}</span>
          </p>
          <p className="mt-3 text-sm text-muted">{t('prog.rirNote')}</p>
        </header>

        {workout.items.length === 0 && <p className="border-t border-line py-5 text-muted">{t('log.empty')}</p>}
        {workout.items.map((it) => (
          <ExerciseBlock key={it.uid} item={it} />
        ))}

        <button className="tap flex w-full items-center justify-center gap-2 rounded-full bg-accent-soft px-6 font-medium text-accent" onClick={() => setPicking(true)}>
          <Icon name="plus" className="size-5" />
          {t('prog.addExercise')}
        </button>
        <button
          className="tap mt-3 w-full rounded-full bg-accent px-6 font-medium text-accent-ink"
          onClick={() => (done === 0 ? setAsking('discard') : open > 0 ? setAsking('finish') : save())}
        >
          {t('log.finish')}
        </button>
        <button className="tap mt-1 w-full rounded-full px-6 text-muted" onClick={() => setAsking('discard')}>
          {t('log.discard')}
        </button>
      </div>

      {picking && (
        <ExercisePicker
          title={t('prog.addExercise')}
          selected={workout.items.map((it) => it.exId)}
          locked={workout.items.filter((it) => it.sets.some((s) => s.done)).map((it) => it.exId)}
          onToggle={(id, on) => (on ? addExercise(id) : workout.items.filter((it) => it.exId === id).forEach((it) => removeExercise(it.uid)))}
          onClose={() => setPicking(false)}
        />
      )}
      {asking === 'finish' && (
        <Confirm title={t('log.finishTitle')} body={t('log.finishBody', { count: open })} action={t('log.finish')} onYes={save} onClose={() => setAsking(null)} />
      )}
      {asking === 'discard' && (
        <Confirm
          title={t('log.discardTitle')}
          body={t(done ? 'log.discardBody' : 'log.nothingBody')}
          action={t('log.discard')}
          onYes={() => {
            discard()
            setView('plan')
          }}
          onClose={() => setAsking(null)}
        />
      )}
    </div>
  )
}
