import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import BodyAtlas from '../components/BodyAtlas'
import Icon from '../components/Icon'
import Legend from '../components/Legend'
import { MUSCLES, MUSCLE_BY_ID, MUSCLE_GROUPS, muscleName } from '../lib/muscles'
import { useUi, type CameraView } from '../store/ui'
import MusclePanel from './MusclePanel'

const VIEWS: CameraView[] = ['front', 'back']
/** Horizontal drag (px) that flips the body. */
const SWIPE = 60

export default function MapScreen({ theme }: { theme: 'light' | 'dark' }) {
  const { t, i18n } = useTranslation()
  const selected = useUi((s) => s.selected)
  const select = useUi((s) => s.select)
  const cameraView = useUi((s) => s.cameraView)
  const setCameraView = useUi((s) => s.setCameraView)
  const dialog = useRef<HTMLDialogElement>(null)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const [dragged, setDragged] = useState(false)
  const view = cameraView
  const flip = () => setCameraView(view === 'front' ? 'back' : 'front')

  const pick = (id: string) => {
    select(id)
    // Turn the body so the chosen muscle is in sight.
    const views = MUSCLE_BY_ID[id]?.views ?? []
    if (views.length && !views.includes(view)) setCameraView(views[0])
  }
  const choose = (id: string) => {
    pick(id)
    dialog.current?.close()
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col lg:flex-row">
      <div className="relative min-h-0 min-w-0 flex-1">
        <div
          className={`absolute inset-0 grid place-items-center px-4 pt-28 pb-32 transition-[padding] duration-300 [container-type:size] sm:pt-32 lg:pt-10 lg:pb-24 ${
            selected ? 'max-lg:pt-20 max-lg:pb-[58%]' : ''
          }`}
          style={{ perspective: '1800px' }}
          onPointerDown={(e) => {
            swipe.current = { x: e.clientX, y: e.clientY }
            setDragged(false)
          }}
          onPointerUp={(e) => {
            const s0 = swipe.current
            swipe.current = null
            if (!s0) return
            const dx = e.clientX - s0.x
            if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(e.clientY - s0.y) * 1.5) {
              setDragged(true)
              flip()
            }
          }}
          onClickCapture={(e) => {
            if (dragged) e.stopPropagation()
          }}
        >
          <div
            className="relative transition-transform duration-700 ease-[cubic-bezier(.2,.7,.2,1)] [transform-style:preserve-3d]"
            style={{ height: 'min(100cqh, 200cqw)', aspectRatio: '1 / 2', transform: `rotateY(${view === 'back' ? 180 : 0}deg)` }}
          >
            {VIEWS.map((v) => (
              <div
                key={v}
                className={`absolute inset-0 [backface-visibility:hidden] ${view === v ? '' : 'pointer-events-none'}`}
                style={v === 'back' ? { transform: 'rotateY(180deg)' } : undefined}
              >
                <BodyAtlas view={v} selected={selected} onSelect={pick} theme={theme} label={t(`map.${v}`)} className="h-full" />
              </div>
            ))}
          </div>
        </div>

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
          <div className="pointer-events-auto flex items-center gap-2">
            <div className="flex rounded-full border border-line bg-surface p-1 shadow-[var(--shadow)]" role="group" aria-label={t('map.side')}>
              {VIEWS.map((v) => (
                <button
                  key={v}
                  onClick={() => setCameraView(v)}
                  aria-pressed={view === v}
                  className={`tap rounded-full px-5 text-[15px] font-medium ${view === v ? 'bg-ink text-bg' : 'text-ink'}`}
                >
                  {t(`map.${v}`)}
                </button>
              ))}
            </div>
            <button
              onClick={flip}
              aria-label={t('map.flip')}
              className="tap grid size-12 place-items-center rounded-full border border-line bg-surface text-ink shadow-[var(--shadow)]"
            >
              <Icon name="flip" className="size-5" />
            </button>
          </div>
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
