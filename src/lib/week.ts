/** Weekday names, Monday first. Capitalised for use as labels; pass false inside a sentence. */
export function weekdays(lang: string, style: 'short' | 'long', capital = true): string[] {
  const f = new Intl.DateTimeFormat(lang, { weekday: style, timeZone: 'UTC' })
  return Array.from({ length: 7 }, (_, i) => {
    const s = f.format(new Date(Date.UTC(2024, 0, 1 + i))).replace(/\.$/, '')
    return capital ? s.charAt(0).toLocaleUpperCase(lang) + s.slice(1) : s
  })
}

/** Today as a Monday-first index. */
export const todayIndex = () => (new Date().getDay() + 6) % 7

/** Rest time as m:ss. */
export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
