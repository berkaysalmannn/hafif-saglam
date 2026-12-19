import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Confirm } from '../components/Dialog'
import { downloadPrograms, pickFile, readPrograms } from '../lib/backup'
import { usePrograms, type Program } from '../store/programs'

/** Backup, restore and erase for everything the user has made. */
export default function DataSettings() {
  const { t } = useTranslation()
  const programs = usePrograms((s) => s.programs)
  const replaceAll = usePrograms((s) => s.replaceAll)
  const [restore, setRestore] = useState<Program[] | null>(null)
  const [erase, setErase] = useState(false)
  const [message, setMessage] = useState('')
  const btn = 'tap rounded-full border border-line px-5 disabled:opacity-45'

  const load = (list: Program[]) => {
    replaceAll(list)
    setMessage(t('prog.imported', { count: list.length }))
  }
  const choose = async () => {
    const file = await pickFile()
    if (!file) return
    try {
      const list = await readPrograms(file)
      setMessage('')
      if (programs.length) setRestore(list)
      else load(list)
    } catch {
      setMessage(t('prog.importFailed'))
    }
  }

  return (
    <>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className={btn} disabled={!programs.length} onClick={() => downloadPrograms(programs, `kas-atlasi-${new Date().toISOString().slice(0, 10)}`)}>
          {t('settings.backup')}
        </button>
        <button className={btn} onClick={choose}>
          {t('settings.restore')}
        </button>
        <button className={btn} disabled={!programs.length} onClick={() => setErase(true)}>
          {t('settings.erase')}
        </button>
      </div>
      <p role="status" className={message ? 'mt-2 text-muted' : 'sr-only'}>
        {message}
      </p>
      {restore && (
        <Confirm
          title={t('settings.restoreTitle')}
          body={t('settings.restoreBody', { count: restore.length })}
          action={t('settings.restoreYes')}
          onYes={() => load(restore)}
          onClose={() => setRestore(null)}
        />
      )}
      {erase && (
        <Confirm
          title={t('settings.eraseTitle')}
          body={t('settings.eraseBody')}
          action={t('settings.erase')}
          onYes={() => {
            replaceAll([])
            setMessage(t('settings.erased'))
          }}
          onClose={() => setErase(false)}
        />
      )}
    </>
  )
}
