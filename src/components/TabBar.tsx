import { useTranslation } from 'react-i18next'
import Icon from './Icon'
import { useUi, type Tab } from '../store/ui'

const TABS: Tab[] = ['map', 'exercises', 'program', 'settings']

/** Bottom bar on phones, left rail on wide screens. */
export default function TabBar() {
  const { t } = useTranslation()
  const tab = useUi((s) => s.tab)
  const setTab = useUi((s) => s.setTab)
  return (
    <nav
      aria-label={t('app.name')}
      className="z-20 flex shrink-0 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:w-24 lg:flex-col lg:gap-1 lg:border-t-0 lg:border-r lg:pt-4 lg:pb-0"
    >
      {TABS.map((id) => {
        const active = tab === id
        return (
          <button
            key={id}
            onClick={() => setTab(id)}
            aria-current={active ? 'page' : undefined}
            className={`tap flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[13px] lg:flex-none lg:py-3 ${
              active ? 'font-semibold text-accent' : 'text-muted'
            }`}
          >
            <span className={`grid h-8 w-14 place-items-center rounded-full ${active ? 'bg-accent-soft' : ''}`}>
              <Icon name={id} />
            </span>
            {t(`tabs.${id}`)}
          </button>
        )
      })}
    </nav>
  )
}
