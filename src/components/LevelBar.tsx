import { useTranslation } from 'react-i18next'
import { muscleColor, muscleLevel } from '../lib/muscleColor'

/** Ten-step bar for an editorial 1-10 score, plus the level word for colour-blind users. */
export default function LevelBar({ score }: { score: number }) {
  const { t } = useTranslation()
  const level = muscleLevel(score)
  return (
    <span className="flex items-center gap-2" aria-label={t(`level.${level}`)}>
      <span className="flex gap-[2px]" aria-hidden>
        {Array.from({ length: 10 }, (_, i) => (
          <span
            key={i}
            className="h-3 w-[5px] rounded-[1px]"
            style={{ background: i < score ? muscleColor(score) : 'var(--line)' }}
          />
        ))}
      </span>
      <span className="w-14 text-sm text-muted">{t(`levelShort.${level}`)}</span>
    </span>
  )
}
