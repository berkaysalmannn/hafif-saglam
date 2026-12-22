import { weightText } from '../lib/weight'
import { rirText } from '../lib/stimulus'
import type { LogSet } from '../store/logs'
import type { WeightUnit } from '../store/settings'

/** "60 kg × 8 (RIR 2), 60 kg × 7"; just the reps when no weight was used. */
export const setsText = (sets: LogSet[], unit: WeightUnit, lang: string) =>
  sets
    .map((s) => `${s.kg ? `${weightText(s.kg, unit, lang)} × ` : ''}${s.reps ?? 0}${s.rir == null ? '' : ` (RIR ${rirText(s.rir)})`}`)
    .join(', ')
