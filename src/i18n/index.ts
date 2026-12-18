import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { LANGS, type Lang } from '../store/settings'

const loaders = import.meta.glob<{ default: Record<string, unknown> }>('./locales/*.json')

export function detectLang(): Lang {
  for (const l of navigator.languages ?? [navigator.language]) {
    if (l.toLowerCase().startsWith('pt')) return 'pt-BR'
    const base = l.split('-')[0] as Lang
    if ((LANGS as readonly string[]).includes(base)) return base
  }
  return 'en'
}

async function load(lang: string) {
  if (i18n.hasResourceBundle(lang, 'translation')) return
  const loader = loaders[`./locales/${lang}.json`]
  if (!loader) return
  const mod = await loader()
  i18n.addResourceBundle(lang, 'translation', mod.default, true, true)
}

/** Loads a language (only on demand) and switches to it. */
export async function setLanguage(lang: Lang) {
  await load(lang)
  if (lang !== 'en') await load('en')
  await i18n.changeLanguage(loaders[`./locales/${lang}.json`] ? lang : 'en')
  document.documentElement.lang = lang
}

export async function initI18n(lang: Lang) {
  await i18n.use(initReactI18next).init({
    lng: 'en',
    fallbackLng: 'en',
    resources: {},
    partialBundledLanguages: true,
    interpolation: { escapeValue: false },
    returnNull: false,
  })
  await setLanguage(lang)
}

export default i18n
