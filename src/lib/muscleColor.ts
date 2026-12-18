/**
 * The single source of truth for muscle colours.
 * 7-10 high (red), 4-6 mid (orange), 1-3 low (yellow), 0/none grey.
 * Actual colour values are CSS variables in styles.css.
 */
export type Level = 'high' | 'mid' | 'low' | 'none'

export function muscleLevel(score: number | undefined | null): Level {
  if (!score || score < 1) return 'none'
  if (score >= 7) return 'high'
  if (score >= 4) return 'mid'
  return 'low'
}

export const LEVEL_VAR: Record<Level, string> = {
  high: '--m-high',
  mid: '--m-mid',
  low: '--m-low',
  none: '--m-none',
}

/** CSS colour expression for a score, e.g. for inline styles. */
export function muscleColor(score: number | undefined | null): string {
  return `var(${LEVEL_VAR[muscleLevel(score)]})`
}

/** Resolve a CSS variable to its current computed value (used by WebGL). */
export function cssVar(name: string, el: Element = document.documentElement): string {
  return getComputedStyle(el).getPropertyValue(name).trim()
}

/** Weekly volume (sets x score/10): 10+ high, 5-10 mid, above 0 low. */
export function volumeLevel(volume: number | undefined): Level {
  if (!volume || volume <= 0) return 'none'
  if (volume >= 10) return 'high'
  if (volume >= 5) return 'mid'
  return 'low'
}
