import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App'
import { detectLang, initI18n } from './i18n'
import { startWebBack } from './lib/back'
import { isNative, startNative } from './lib/native'
import { useSettings } from './store/settings'

const lang = useSettings.getState().lang ?? detectLang()

initI18n(lang).then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  if (isNative) startNative()
  else startWebBack()
})

// Offline copy for browsers and the installed web app. The Android app ships its files already.
if (import.meta.env.PROD && !isNative) {
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }))
}
