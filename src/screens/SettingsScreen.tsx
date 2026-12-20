import Logo from '../components/Logo'
import { LANG_NAMES } from '../i18n/names'
import { useTranslation } from 'react-i18next'
import { setLanguage } from '../i18n'
import DataSettings from './DataSettings'
import { LANGS, useSettings, type Lang, type ThemePref, type WeightUnit } from '../store/settings'

const UNITS: WeightUnit[] = ['kg', 'lb']
const THEMES: ThemePref[] = ['system', 'light', 'dark']
const THEME_KEY: Record<ThemePref, string> = { system: 'themeSystem', light: 'themeLight', dark: 'themeDark' }

function Choice<T extends string>({ value, options, label, onChange }: { value: T; options: { v: T; text: string }[]; label: string; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.v}
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={`tap rounded-full border px-4 ${value === o.v ? 'border-accent bg-accent text-accent-ink' : 'border-line'}`}
        >
          {o.text}
        </button>
      ))}
    </div>
  )
}

export default function SettingsScreen() {
  const { t, i18n } = useTranslation()
  const theme = useSettings((s) => s.theme)
  const setTheme = useSettings((s) => s.setTheme)
  const unit = useSettings((s) => s.unit)
  const setUnit = useSettings((s) => s.setUnit)
  const setLang = useSettings((s) => s.setLang)
  const current = (LANGS as readonly string[]).includes(i18n.language) ? (i18n.language as Lang) : 'en'

  return (
    <div className="mx-auto max-w-xl px-4 pt-8 pb-12 sm:px-6">
      <h1 className="display text-[2.5rem]">{t('settings.title')}</h1>

      <section className="mt-8">
        <h2 className="mb-3 font-semibold">{t('settings.language')}</h2>
        <Choice
          value={current}
          label={t('settings.language')}
          options={LANGS.map((l) => ({ v: l, text: LANG_NAMES[l] }))}
          onChange={(l) => {
            setLang(l)
            void setLanguage(l)
          }}
        />
      </section>

      <section className="mt-8">
        <h2 className="mb-3 font-semibold">{t('settings.theme')}</h2>
        <Choice value={theme} label={t('settings.theme')} options={THEMES.map((v) => ({ v, text: t(`settings.${THEME_KEY[v]}`) }))} onChange={setTheme} />
      </section>

      <section className="mt-8">
        <h2 className="mb-3 font-semibold">{t('settings.unit')}</h2>
        <Choice value={unit} label={t('settings.unit')} options={UNITS.map((v) => ({ v, text: v }))} onChange={setUnit} />
      </section>

      <section className="mt-8 border-t border-line pt-6">
        <h2 className="font-semibold">{t('settings.data')}</h2>
        <p className="text-muted">{t('settings.dataNote')}</p>
        <DataSettings />
      </section>

      <section className="mt-8 border-t border-line pt-6">
        <div className="mb-6 flex items-center gap-3">
          <Logo className="size-12" />
          <p className="display text-[1.75rem]">{t('app.name')}</p>
        </div>
        <a
          href="https://berkaysalmannn.github.io/hafif-saglam/privacy.html"
          target="_blank"
          rel="noopener noreferrer"
          className="mb-4 inline-flex min-h-12 items-center text-accent underline underline-offset-4"
        >
          {t('settings.privacy')}
        </a>
        <h2 className="font-semibold">{t('settings.credits')}</h2>
        <p className="text-muted">{t('settings.creditsBody')}</p>
        <p className="mt-4 text-muted">{t('settings.medical')}</p>
      </section>
    </div>
  )
}
