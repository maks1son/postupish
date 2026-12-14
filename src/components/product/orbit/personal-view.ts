import { useState } from 'react'

// Preserve only view controls on this history entry. A fresh visit gets the
// current day, while Back can still find the sixth row of an expanded list.
export function useOverviewView<T extends string | boolean>(key: string, initial: T, allowed?: readonly T[]) {
  const [value, setValue] = useState<T>(() => {
    const saved = window.history.state?.orbitOverview?.[key]
    return typeof saved === typeof initial && (!allowed || allowed.includes(saved)) ? saved : initial
  })
  function update(next: T) {
    setValue(next)
    try {
      const current = window.history.state
      window.history.replaceState({ ...current, orbitOverview: { ...current?.orbitOverview, [key]: next } }, '')
    } catch { /* Private or restricted contexts can still use the current screen. */ }
  }
  return [value, update] as const
}
