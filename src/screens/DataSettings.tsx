import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Confirm } from '../components/Dialog'
import { setLanguage } from '../i18n'
import { pickFile, readBackup, saveBackup, type Backup } from '../lib/backup'
import { useLogs } from '../store/logs'
import { usePrograms } from '../store/programs'
import { useSettings } from '../store/settings'

/** Backup, restore and erase for everything the user has made. */
export default function DataSettings() {
  const { t, i18n } = useTranslation()
  const { theme, unit, lang, backupAt, setBackupAt, setTheme, setUnit, setLang } = useSettings()
  const programs = usePrograms((s) => s.programs)
  const replaceAll = usePrograms((s) => s.replaceAll)
  const [restore, setRestore] = useState<Backup | null>(null)
  const history = useLogs((s) => s.history)
  const replaceHistory = useLogs((s) => s.replaceHistory)
  const [erase, setErase] = useState<'programs' | 'logs' | null>(null)
  const [message, setMessage] = useState('')
  const btn = 'tap rounded-full border border-line px-5 disabled:opacity-45'

  const load = ({ programs: list, workouts, settings }: Backup) => {
    replaceAll(list)
    if (workouts) replaceHistory(workouts)
    if (settings.theme) setTheme(settings.theme)
    if (settings.unit) setUnit(settings.unit)
    if (settings.lang) {
      setLang(settings.lang)
      void setLanguage(settings.lang)
    }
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

  const backUp = async () => {
    try {
      if (await saveBackup(programs, history, { theme, unit, lang: lang ?? undefined })) setBackupAt(Date.now())
      setMessage('')
    } catch {
      setMessage(t('prog.exportFailed'))
    }
  }

  return (
    <>
      <p className="mt-1 text-muted">{t('settings.backupNote')}</p>
      <p className="mt-1 text-muted">
        {backupAt ? t('settings.lastBackup', { date: new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' }).format(backupAt) }) : t('settings.noBackup')}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className={btn} disabled={!programs.length && !history.length} onClick={backUp}>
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
