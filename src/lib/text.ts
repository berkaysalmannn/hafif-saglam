import { useEffect, useState } from 'react'
import type { TextBundle } from './exercises'

const loaders = import.meta.glob<{ default: TextBundle }>('../data/text/*.json')
const cache: Record<string, TextBundle> = {}

async function loadText(lang: string): Promise<TextBundle> {
  if (cache[lang]) return cache[lang]
  const loader = loaders[`../data/text/${lang}.json`]
  if (!loader) return lang === 'en' ? {} : loadText('en')
  cache[lang] = (await loader()).default
  return cache[lang]
}

/** Exercise texts for a language (loaded on demand), with English as fallback per entry. */
export function useExerciseText(lang: string): { text: TextBundle | null; fallback: TextBundle | null } {
  const [state, setState] = useState<{ text: TextBundle | null; fallback: TextBundle | null }>({
    text: cache[lang] ?? null,
    fallback: cache.en ?? null,
  })
  useEffect(() => {
    let live = true
    Promise.all([loadText(lang), loadText('en')]).then(([text, fallback]) => {
      if (live) setState({ text, fallback })
    })
    return () => {
      live = false
    }
  }, [lang])
  return state
}
