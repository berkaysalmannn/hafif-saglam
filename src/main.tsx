import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App'
import { detectLang, initI18n } from './i18n'
import { useSettings } from './store/settings'

const lang = useSettings.getState().lang ?? detectLang()

initI18n(lang).then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
