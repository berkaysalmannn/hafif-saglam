import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from './Icon'

/** One repetition on a loop. A moving picture instead of a video file: it starts by itself, loops without a gap and works offline everywhere. */
export default function ExerciseVideo({ id, name }: { id: string; name: string }) {
  const { t } = useTranslation()
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [missing, setMissing] = useState(false)
  if (missing) return null
  return (
    <section className="mt-8" aria-labelledby="video">
      <h2 id="video" className="mb-2 text-lg font-semibold">
        {t('video.title')}
      </h2>
      <button
        className="relative block aspect-video w-full [@media(max-height:500px)]:max-w-[26rem] overflow-hidden rounded-[var(--radius-m)] border border-line bg-[var(--video-bg)]"
        aria-label={t(playing ? 'video.pause' : 'video.play', { name })}
        onClick={() => setPlaying(!playing)}
      >
        <img
          src={`${import.meta.env.BASE_URL}videos/${id}${playing ? '.avif' : '-still.webp'}`}
          alt=""
          className="size-full object-contain"
          // An old browser without AVIF still gets the first picture
          onError={() => (playing ? setPlaying(false) : setMissing(true))}
        />
        <span className="absolute right-3 bottom-3 grid size-11 place-items-center rounded-full border border-line bg-surface text-ink">
          <Icon name={playing ? 'pause' : 'play'} className="size-5" />
        </span>
      </button>
      <p className="mt-2 max-w-[65ch] text-sm text-muted">{t('video.note')}</p>
    </section>
  )
}
