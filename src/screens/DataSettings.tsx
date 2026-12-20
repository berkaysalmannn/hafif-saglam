import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Confirm } from '../components/Dialog'
import { downloadPrograms, pickFile, readBackup, type Backup } from '../lib/backup'
import { useLogs } from '../store/logs'
import { usePrograms } from '../store/programs'

/** Backup, restore and erase for everything the user has made. */
export default function DataSettings() {
  const { t } = useTranslation()
  const programs = usePrograms((s) => s.programs)
  const replaceAll = usePrograms((s) => s.replaceAll)
  const [restore, setRestore] = useState<Backup | null>(null)
  const history = useLogs((s) => s.history)
  const replaceHistory = useLogs((s) => s.replaceHistory)
  const [erase, setErase] = useState<'programs' | 'logs' | null>(null)
  const [message, setMessage] = useState('')
  const btn = 'tap rounded-full border border-line px-5 disabled:opacity-45'

  const load = ({ programs: list, workouts }: Backup) => {
    replaceAll(list)
    if (workouts) replaceHistory(workouts)
    setMessage([t('prog.imported', { count: list.length }), workouts?.length ? t('settings.logsLoaded', { count: workouts.length }) : ''].join(' '))
  }
  const choose = async () => {
    const file = await pickFile()
    if (!file) return
    try {
      const list = await readBackup(file)
      setMessage('')
      if (programs.length || history.length) setRestore(list)
      else load(list)
    } catch {
      setMessage(t('prog.importFailed'))
    }
  }

  return (
    <>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className={btn} disabled={!programs.length && !history.length} onClick={() => downloadPrograms(programs, `hafif-saglam-${new Date().toISOString().slice(0, 10)}`, history)}>
          {t('settings.backup')}
        </button>
        <button className={btn} onClick={choose}>
          {t('settings.restore')}
        </button>
        <button className={btn} disabled={!programs.length} onClick={() => setErase('programs')}>
          {t('settings.erase')}
        </button>
        <button className={btn} disabled={!history.length} onClick={() => setErase('logs')}>
          {t('settings.eraseLogs')}
        </button>
      </div>
      <p role="status" className={message ? 'mt-2 text-muted' : 'sr-only'}>
        {message}
      </p>
      {restore && (
        <Confirm
          title={t('settings.restoreTitle')}
          body={[t('settings.restoreBody', { count: restore.programs.length }), restore.workouts ? t('settings.restoreLogs', { count: restore.workouts.length }) : ''].join(' ')}
          action={t('settings.restoreYes')}
          onYes={() => load(restore)}
          onClose={() => setRestore(null)}
        />
      )}
      {erase === 'programs' && (
        <Confirm
          title={t('settings.eraseTitle')}
          body={t('settings.eraseBody')}
          action={t('settings.erase')}
          onYes={() => {
            replaceAll([])
            setMessage(t('settings.erased'))
          }}
          onClose={() => setErase(null)}
        />
      )}
      {erase === 'logs' && (
        <Confirm
          title={t('settings.eraseLogsTitle')}
          body={t('settings.eraseLogsBody')}
          action={t('settings.eraseLogs')}
          onYes={() => {
            replaceHistory([])
            setMessage(t('settings.logsErased'))
          }}
          onClose={() => setErase(null)}
        />
      )}
    </>
  )
}
