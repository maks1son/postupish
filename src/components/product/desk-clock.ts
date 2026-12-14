import { useEffect, useState } from 'react'

// All published cutoffs in the catalogue have minute precision. Wake at the
// boundary, not a minute after opening the page; resync after a hidden tab or BFCache.
export function useMinuteClock(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer: number | undefined
    const sync = () => {
      window.clearTimeout(timer)
      if (document.hidden) return
      const next = new Date()
      setNow(previous => previous.getTime() === next.getTime() ? previous : next)
      timer = window.setTimeout(sync, 60_000 - next.getTime() % 60_000)
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('pageshow', sync)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('pageshow', sync)
    }
  }, [])
  return now
}

const longDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' })
const shortDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' })
const clock = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' })

// officialDay and localDay are civil-date keys (UTC midnight), not deadlines.
// No hour specified by the organizer means there is no instant to convert.
export function shiftedCutoff(officialDay: number, closesAt?: string) {
  if (!closesAt || !Number.isFinite(officialDay) || !/T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:\d{2})$/i.test(closesAt)) return
  const at = Date.parse(closesAt)
  if (!Number.isFinite(at)) return
  const date = new Date(at)
  const localDay = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  if (localDay === officialDay) return
  const time = clock.format(at)
  return { at, localDay, label: longDate.format(at) + ', ' + time, short: shortDate.format(at) + ', ' + time }
}
