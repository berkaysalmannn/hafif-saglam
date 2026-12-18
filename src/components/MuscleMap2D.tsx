import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import front from '../assets/muscles-front.svg?raw'
import back from '../assets/muscles-back.svg?raw'
import { muscleLevel } from '../lib/muscleColor'

interface Props {
  /** muscle id -> 1-10 score. Unlisted muscles stay grey. */
  scores: Record<string, number>
  onSelect?: (id: string) => void
  className?: string
}

/** Front and back flat muscle maps, coloured with the shared muscle colour rule. */
export default function MuscleMap2D({ scores, onSelect, className = '' }: Props) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    ref.current?.querySelectorAll<SVGPathElement>('path.muscle').forEach((p) => {
      const level = muscleLevel(scores[p.dataset.muscle ?? ''])
      if (level === 'none') p.removeAttribute('data-level')
      else p.setAttribute('data-level', level)
    })
  }, [scores])

  const onClick = (e: React.MouseEvent) => {
    const el = (e.target as Element).closest('[data-muscle]')
    const id = el?.getAttribute('data-muscle')
    if (id && onSelect) onSelect(id)
  }

  return (
    <div ref={ref} className={`map2d grid grid-cols-2 gap-2 ${onSelect ? 'interactive' : ''} ${className}`} onClick={onClick}>
      <figure className="m-0">
        <div className="[&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: front }} />
        <figcaption className="text-center text-sm text-muted">{t('map.front')}</figcaption>
      </figure>
      <figure className="m-0">
        <div className="[&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: back }} />
        <figcaption className="text-center text-sm text-muted">{t('map.back')}</figcaption>
      </figure>
    </div>
  )
}
