import { lazy, Suspense, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from '../components/Icon'
import Legend from '../components/Legend'
import MuscleMap2D from '../components/MuscleMap2D'
import { MUSCLES, MUSCLE_GROUPS, muscleName } from '../lib/muscles'
import { useUi, type CameraView } from '../store/ui'
import MusclePanel from './MusclePanel'

const Scene = lazy(() => import('./Scene'))

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

function SceneSkeleton() {
  const { t } = useTranslation()
  return (
    <div className="absolute inset-0 grid place-items-center" role="status" aria-label={t('app.loading')}>
      <svg viewBox="0 0 100 220" className="skeleton h-[62%] text-line" aria-hidden>
        <circle cx="50" cy="18" r="12" fill="currentColor" />
        <path d="M28 40h44l8 70-10 4-6-44-2 46 4 98H54l-4-80-4 80H34l4-98-2-46-6 44-10-4z" fill="currentColor" />
      </svg>
    </div>
  )
}

const VIEWS: CameraView[] = ['front', 'side', 'back']

export default function MapScreen({ theme }: { theme: 'light' | 'dark' }) {
  const { t, i18n } = useTranslation()
  const selected = useUi((s) => s.selected)
  const select = useUi((s) => s.select)
  const cameraView = useUi((s) => s.cameraView)
  const setCameraView = useUi((s) => s.setCameraView)
  const webgl = useMemo(hasWebGL, [])
  const dialog = useRef<HTMLDialogElement>(null)

  const choose = (id: string) => {
    select(id)
    dialog.current?.close()
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col lg:flex-row">
      <div className="relative min-h-0 min-w-0 flex-1">
        {webgl ? (
          <>
            <Suspense fallback={<SceneSkeleton />}>
              <Scene theme={theme} />
            </Suspense>
          </>
        ) : (
          <div className="mx-auto max-w-xl overflow-y-auto p-5 pt-28">
            <p className="mb-4 text-muted">{t('map.noWebgl')}</p>
            <MuscleMap2D scores={selected ? { [selected]: 10 } : {}} onSelect={select} />
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 p-4 sm:p-6">
          <div className={`max-w-[16rem] ${selected ? 'max-lg:invisible' : ''}`}>
            <h1 className="display text-[2.5rem] text-ink sm:text-[3.25rem]">{t('app.name')}</h1>
            <p className="mt-1 text-[15px] text-muted">{t('map.hint')}</p>
          </div>
          <button
            className="tap pointer-events-auto flex items-center gap-2 rounded-full border border-line bg-surface px-4 text-[15px] shadow-[var(--shadow)]"
            onClick={() => dialog.current?.showModal()}
          >
            <Icon name="list" className="size-5" />
            <span className="hidden sm:inline">{t('map.allMuscles')}</span>
          </button>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 p-4 sm:items-start sm:p-6">
          {webgl && (
            <div
              className="pointer-events-auto flex rounded-full border border-line bg-surface p-1 shadow-[var(--shadow)]"
              role="group"
              aria-label={t('map.pickMuscle')}
            >
              {VIEWS.map((v) => (
                <button
                  key={v}
                  onClick={() => setCameraView(v)}
                  aria-pressed={cameraView === v && !selected}
                  className={`tap rounded-full px-5 text-[15px] font-medium ${
                    cameraView === v && !selected ? 'bg-ink text-bg' : 'text-ink'
                  }`}
                >
                  {t(`map.${v}`)}
                </button>
              ))}
            </div>
          )}
          <Legend className="pointer-events-auto justify-center rounded-xl bg-bg/70 px-3 py-1 backdrop-blur-0" />
        </div>
      </div>

      {selected && (
        <aside
          key={selected}
          className="sheet-enter absolute inset-x-0 bottom-0 z-10 max-h-[56%] rounded-t-[var(--radius-m)] border-t border-line bg-surface shadow-[var(--shadow)] lg:static lg:max-h-none lg:w-[400px] lg:shrink-0 lg:rounded-none lg:border-t-0 lg:border-l lg:shadow-none"
        >
          <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line lg:hidden" aria-hidden />
          <MusclePanel id={selected} onClose={() => select(null)} />
        </aside>
      )}

      <dialog
        ref={dialog}
        className="m-auto max-h-[80vh] w-[min(28rem,92vw)] rounded-[var(--radius-m)] border border-line bg-surface p-0 text-ink shadow-[var(--shadow)] backdrop:bg-black/40"
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-2">
          <h2 className="display text-2xl">{t('map.allMuscles')}</h2>
          <button className="tap grid place-items-center rounded-full text-muted" onClick={() => dialog.current?.close()} aria-label={t('panel.close')}>
            <Icon name="close" />
          </button>
        </div>
        <div className="max-h-[calc(80vh-4rem)] overflow-y-auto px-5 pb-4">
          {MUSCLE_GROUPS.map((g) => (
            <section key={g} className="pt-3">
              <h3 className="text-sm text-muted">{t(`groups.${g}`)}</h3>
              <ul>
                {MUSCLES.filter((m) => m.group === g).map((m) => (
                  <li key={m.id}>
                    <button
                      onClick={() => choose(m.id)}
                      aria-current={selected === m.id}
                      className={`tap flex w-full items-center gap-3 rounded-lg px-2 text-left ${
                        selected === m.id ? 'bg-accent-soft' : 'hover:bg-bg'
                      }`}
                    >
                      <span className="flex-1">{muscleName(m.id, i18n.language)}</span>
                      {m.deep && (
                        <span className="flex items-center gap-1 text-sm text-muted">
                          <Icon name="layers" className="size-4" />
                          {t('map.deep')}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </dialog>
    </div>
  )
}
