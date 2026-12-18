import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemePref = 'system' | 'light' | 'dark'
export const LANGS = ['tr', 'en', 'es', 'de', 'fr', 'pt-BR'] as const
export type Lang = (typeof LANGS)[number]

interface SettingsState {
  version: 1
  lang: Lang | null
  theme: ThemePref
  setLang: (lang: Lang) => void
  setTheme: (theme: ThemePref) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      version: 1,
      lang: null,
      theme: 'system',
      setLang: (lang) => set({ lang }),
      setTheme: (theme) => set({ theme }),
    }),
    { name: 'kas-atlasi-settings', version: 1 },
  ),
)
