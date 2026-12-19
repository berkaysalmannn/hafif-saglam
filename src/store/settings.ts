import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemePref = 'system' | 'light' | 'dark'
export type WeightUnit = 'kg' | 'lb'
export const LANGS = ['tr', 'en', 'es', 'de', 'fr', 'pt-BR'] as const
export type Lang = (typeof LANGS)[number]

interface SettingsState {
  version: 2
  lang: Lang | null
  theme: ThemePref
  unit: WeightUnit
  setLang: (lang: Lang) => void
  setTheme: (theme: ThemePref) => void
  setUnit: (unit: WeightUnit) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      version: 2,
      lang: null,
      theme: 'dark',
      unit: 'kg',
      setLang: (lang) => set({ lang }),
      setTheme: (theme) => set({ theme }),
      setUnit: (unit) => set({ unit }),
    }),
    {
      name: 'kas-atlasi-settings',
      version: 2,
      // v2: dark is the default look; an untouched "system" choice moves to it.
      migrate: (old, from) => {
        const s = old as Partial<SettingsState>
        if (from < 2 && s.theme === 'system') s.theme = 'dark'
        return s as SettingsState
      },
    },
  ),
)
