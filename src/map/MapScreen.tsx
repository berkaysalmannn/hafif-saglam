import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import BodyAtlas from '../components/BodyAtlas'
import Logo from '../components/Logo'
import Icon from '../components/Icon'
import { MUSCLES, MUSCLE_BY_ID, MUSCLE_GROUPS, muscleLocal, muscleName } from '../lib/muscles'
import { shortLatin } from '../lib/muscleLatin'
import { useUi, type CameraView } from '../store/ui'
import MusclePanel from './MusclePanel'

const VIEWS: CameraView[] = ['front', 'back']
/** Horizontal drag (px) that flips the body. */
const SWIPE = 28
/** Duration (ms) matching the CSS flip animation. */
const FLIP_MS = 180

export default function MapScreen({ theme }: { theme: 'light' | 'dark' }) {
  const { t, i18n } = useTranslation()
  const selected = useUi((s) => s.selected)
  const select = useUi((s) => s.select)
  const cameraView = useUi((s) => s.cameraView)
  const setCameraView = useUi((s) => s.setCameraView)
  const dialog = useRef<HTMLDialogElement>(null)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const prevView = useRef<CameraView>(cameraView)
  const [dragged, setDragged] = useState(false)
  const [turnNonce, setTurnNonce] = useState(0)
  const [turning, setTurning] = useState(false)
  const view = cameraView
  const flip = () => setCameraView(view === 'front' ? 'back' : 'front')
  const turnClass = turning ? (turnNonce % 2 === 0 ? 'is-turning-a' : 'is-turning-b') : ''

  // Trigger the depth/scale/shadow turn motion only when the view actually changes.
  useEffect(() => {
    if (prevView.current === view) return
    prevView.current = view
    setTurnNonce((n) => n + 1)
    setTurning(true)
    const timer = window.setTimeout(() => setTurning(false), FLIP_MS)
    return () => window.clearTimeout(timer)
  }, [view])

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
    <div className="relative flex h-full min-h-0 flex-col beside:flex-row">
      <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
        <div
          className="atlas-flip-stage touch-pan-y absolute inset-0 grid place-items-center px-4 pt-[6.75rem] pb-[5.5rem] [container-type:size] sm:pt-32 lg:pt-10 lg:pb-24 [@media(max-height:500px)]:pt-3 [@media(max-height:500px)]:pb-3"
          onPointerDown={(e) => {
            swipe.current = { x: e.clientX, y: e.clientY }
            setDragged(false)
          }}
          // Turns while the finger is still moving, once per swipe
          onPointerMove={(e) => {
            const s0 = swipe.current
            if (!s0) return
            const dx = e.clientX - s0.x
            if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(e.clientY - s0.y) * 1.5) {
              swipe.current = null
              setDragged(true)
              flip()
            }
          }}
          onPointerUp={() => (swipe.current = null)}
          onPointerCancel={() => (swipe.current = null)}
          onClickCapture={(e) => {
            if (dragged) e.stopPropagation()
          }}
        >
          {/* The whole body stays above the sheet, so a chosen calf is as visible as a chosen chest.
              Mobile sheet offset uses GPU transform only (60 fps on phones). */}
          <div
            className={`relative transition-transform duration-300 ease-[var(--ease)] will-change-transform ${
              selected ? 'below:-translate-y-[39%] below:scale-[0.55] [@media(min-height:1000px)]:below:-translate-y-[37.5%] [@media(min-height:1000px)]:below:scale-[0.52] [@media(max-height:700px)]:below:-translate-y-[51%]' : ''
            }`}
            style={{ height: 'min(100cqh, 200cqw)', aspectRatio: '1 / 2' }}
          >
            {/* Subtle floor shadow that tightens and deepens during the 3D turn. */}
            <div
              aria-hidden
              className={`atlas-turn-shadow pointer-events-none absolute -bottom-2 left-1/2 h-5 w-[64%] -translate-x-1/2 rounded-full ${turnClass}`}
            />

            {/* Depth + slight scale dip during the flip (transform only, never unmounts children). */}
            <div className={`atlas-flip-depth relative h-full w-full ${turnClass}`}>
              <div
                className="atlas-flip-card relative h-full w-full"
                style={{ transform: `rotateY(${view === 'back' ? 180 : 0}deg)` }}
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

            {/* Subtle turning shadow veil across the figure at the midpoint of the turn. */}
            <div aria-hidden className={`atlas-turn-veil pointer-events-none absolute inset-0 rounded-full ${turnClass}`} />
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 p-4 sm:p-6">
          <div className={`max-w-[16rem] transition-opacity duration-200 ${selected ? 'below:pointer-events-none below:opacity-0 [@media(max-height:500px)]:opacity-0' : 'opacity-100'}`}>
            <h1 className="display flex items-center gap-2 text-[2.125rem] whitespace-nowrap text-ink sm:text-[3.25rem]">
              <Logo className="size-9 shrink-0 sm:size-12" />
              {t('app.name')}
            </h1>
            <p className="mt-1 text-[15px] text-muted">{t('map.hint')}</p>
          </div>
          <button
            className="tap pointer-events-auto flex items-center gap-2 rounded-full border border-line bg-surface px-4 text-[15px] shadow-[var(--shadow)] transition-transform duration-150 active:scale-95"
            onClick={() => dialog.current?.showModal()}
          >
            <Icon name="list" className="size-5" />
            <span className="hidden sm:inline [@media(max-height:500px)]:hidden">{t('map.allMuscles')}</span>
          </button>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center [@media(max-height:500px)]:items-start gap-3 p-4 sm:items-start sm:p-6">
          <div className="pointer-events-auto flex items-center gap-2">
            <div className="flex rounded-full border border-line bg-surface p-1 shadow-[var(--shadow)]" role="group" aria-label={t('map.side')}>
              {VIEWS.map((v) => (
                <button
                  key={v}
                  onClick={() => setCameraView(v)}
                  aria-pressed={view === v}
                  className={`tap rounded-full px-5 text-[15px] font-medium transition-transform duration-150 active:scale-95 ${
                    view === v ? 'bg-ink text-bg' : 'text-ink'
                  }`}
                >
                  {t(`map.${v}`)}
                </button>
              ))}
            </div>
            <button
              onClick={flip}
              aria-label={t('map.flip')}
              className="tap grid size-12 place-items-center rounded-full border border-line bg-surface text-ink shadow-[var(--shadow)] transition-transform duration-150 active:scale-95"
            >
              <span
                className="inline-flex transition-transform duration-500 ease-[var(--ease)]"
                style={{ transform: `rotate(${view === 'back' ? 180 : 0}deg)` }}
              >
                <Icon name="flip" className="size-5" />
              </span>
            </button>
          </div>
        </div>
      </div>

      {selected && (
        <aside
          className="sheet-enter absolute inset-x-0 bottom-0 z-10 flex max-h-[56%] flex-col rounded-t-[var(--radius-m)] border-t border-line bg-surface shadow-[var(--shadow)] beside:static beside:max-h-none beside:w-[min(400px,50%)] beside:shrink-0 beside:rounded-none beside:border-t-0 beside:border-l beside:shadow-none [@media(max-height:700px)]:below:max-h-[60%]"
        >
          <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line beside:hidden" aria-hidden />
          <div key={selected} className="panel-content-enter flex min-h-0 flex-1 flex-col">
            <MusclePanel id={selected} onClose={() => select(null)} />
          </div>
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
                      <span className="flex min-w-0 flex-1 flex-col py-1 leading-tight">
                        <span>{shortLatin(muscleName(m.id))}</span>
                        <span className="text-sm text-muted">{muscleLocal(m.id, i18n.language)}</span>
                      </span>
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
