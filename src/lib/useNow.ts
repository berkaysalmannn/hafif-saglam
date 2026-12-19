import { useEffect, useState } from 'react'

/** Current time, refreshed every second while `on`. */
export function useNow(on = true): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!on) return
    const tick = () => setNow(Date.now())
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [on])
  return now
}
