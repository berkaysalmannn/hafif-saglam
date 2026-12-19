import { useTranslation } from 'react-i18next'
import { LEVEL_VAR, type Level } from '../lib/muscleColor'

const LEVELS: Level[] = ['high', 'mid', 'low', 'none']

export default function Legend({ className = '', kind = 'level' }: { className?: string; kind?: 'level' | 'volume' }) {
  const { t } = useTranslation()
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted ${className}`} aria-label={t('map.legend')}>
      {LEVELS.map((l) => (
        <li key={l} className="flex items-center gap-1.5">
          <span className="size-3 rounded-full" style={{ background: `var(${LEVEL_VAR[l]})` }} aria-hidden />
          {t(`${kind}.${l}`)}
        </li>
      ))}
    </ul>
  )
}
