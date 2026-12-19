import type { WeightUnit } from '../store/settings'

const KG_PER_LB = 0.45359237
const round = (x: number) => Math.round(x * 100) / 100

/** Weights are stored in kg; the unit only changes what is shown and typed. */
export const fromKg = (kg: number, unit: WeightUnit) => round(unit === 'lb' ? kg / KG_PER_LB : kg)
export const toKg = (value: number, unit: WeightUnit) => (unit === 'lb' ? value * KG_PER_LB : value)

/** A plain number for input fields, with the language's decimal sign. */
export const plain = (x: number, lang: string) => new Intl.NumberFormat(lang, { maximumFractionDigits: 2, useGrouping: false }).format(x)

/** "62,5 kg" or "135 lb". */
export const weightText = (kg: number, unit: WeightUnit, lang: string, digits = 2) =>
  new Intl.NumberFormat(lang, { style: 'unit', unit: unit === 'lb' ? 'pound' : 'kilogram', maximumFractionDigits: digits }).format(fromKg(kg, unit))

/** Reads what someone typed, with a comma or a dot. null = empty, undefined = not a number. */
export function parseAmount(text: string, decimals: boolean): number | null | undefined {
  const s = text.trim().replace(',', '.')
  if (!s) return null
  if (!(decimals ? /^\d{0,4}(\.\d{0,2})?$/ : /^\d{1,3}$/).test(s)) return undefined
  return s === '.' ? null : Number(s)
}
