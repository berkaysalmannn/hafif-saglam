import { useEffect, useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from './Icon'

interface Props {
  title: string
  onClose: () => void
  children: React.ReactNode
  /** Full-height sheet with its own scrolling, for long lists. */
  tall?: boolean
}

/** Modal sheet: at the bottom on phones, centred on wide screens. Mount it to open it. */
export default function Dialog({ title, onClose, children, tall }: Props) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const el = ref.current
    if (el && !el.open) el.showModal()
    return () => el?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      className={`mx-auto mt-auto mb-0 w-full max-w-xl overflow-hidden rounded-t-[var(--radius-m)] bg-surface p-0 text-ink shadow-[var(--shadow)] backdrop:bg-[var(--scrim)] sm:my-auto sm:rounded-[var(--radius-m)] ${tall ? 'h-[92dvh] max-h-none sm:h-[80dvh]' : 'max-h-[85dvh]'}`}
    >
      <div className="flex h-full max-h-[inherit] flex-col">
        <div className="flex items-center justify-between gap-3 py-2 pr-2 pl-5">
          <h2 id={id} className="text-lg font-semibold">
            {title}
          </h2>
          <button className="tap grid place-items-center rounded-full hover:bg-bg" onClick={onClose} aria-label={t('panel.close')}>
            <Icon name="close" className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

/** Yes/no question for actions that cannot be undone. */
export function Confirm({ title, body, action, onYes, onClose }: { title: string; body: string; action: string; onYes: () => void; onClose: () => void }) {
  const { t } = useTranslation()
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="px-5 pb-5">
        <p className="text-muted">{body}</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button className="tap rounded-full border border-line px-5" onClick={onClose}>
            {t('prog.cancel')}
          </button>
          <button
            className="tap rounded-full bg-ink px-5 font-medium text-bg"
            onClick={() => {
              onYes()
              onClose()
            }}
          >
            {action}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
