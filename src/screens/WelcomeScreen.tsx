import { useTranslation } from 'react-i18next'
import Logo from '../components/Logo'
import { setLanguage } from '../i18n'
import { LANG_NAMES } from '../i18n/names'
import { LANGS, useSettings, type Lang } from '../store/settings'

/** First launch only: who we are, the language, and one button into the map. */
export default function WelcomeScreen() {
  const { t, i18n } = useTranslation()
  const setLang = useSettings((s) => s.setLang)
  const enter = useSettings((s) => s.setWelcomed)
  const current = (LANGS as readonly string[]).includes(i18n.language) ? i18n.language : 'en'

  return (
    <main className="relative h-full overflow-hidden bg-bg">
      <div className="relative flex h-full flex-col justify-center gap-5 overflow-y-auto px-6 pt-[calc(var(--safe-top)+1.5rem)] pb-[calc(var(--safe-bottom)+1.75rem)]">
        <div className="m-auto w-full max-w-md">
          <Logo animate className="size-20" />
          <h1 className="display mt-3 text-[3.5rem] lg:text-[5rem]">{t('app.name')}</h1>
          <p className="mt-3 text-[1.125rem] text-balance">{t('welcome.lead')}</p>
          <p className="mt-1 text-muted">{t('welcome.note')}</p>
          <button className="tap mt-6 w-full rounded-full bg-accent px-6 text-[1.125rem] font-semibold text-accent-ink transition-transform duration-150 active:scale-[0.98]" onClick={enter}>
            {t('welcome.start')}
          </button>
          <select
            aria-label={t('settings.language')}
            className="select tap mt-3 w-full rounded-full border border-line bg-surface px-5 text-ink"
            value={current}
            onChange={(e) => {
              const l = e.target.value as Lang
              setLang(l)
              void setLanguage(l)
            }}
          >
            {LANGS.map((l) => (
              <option key={l} value={l}>{LANG_NAMES[l]}</option>
            ))}
          </select>
        </div>
      </div>
    </main>
  )
}
