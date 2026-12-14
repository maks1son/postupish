import { useSyncExternalStore } from 'react'

const key = 'postupish.orbit.paused.v1'
const listeners = new Set<() => void>()

function read() {
  try { return localStorage.getItem(key) === 'true' } catch { return false }
}
let paused = read()
function emit() { listeners.forEach(fn => fn()) }
function fromOtherWindow(event: StorageEvent) {
  if (event.key !== key && event.key !== null) return
  paused = read()
  emit()
}
function listen(fn: () => void) {
  if (!listeners.size) window.addEventListener('storage', fromOtherWindow)
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
    if (!listeners.size) window.removeEventListener('storage', fromOtherWindow)
  }
}
function setPaused(value: boolean | ((current: boolean) => boolean)) {
  paused = typeof value === 'boolean' ? value : value(paused)
  try { localStorage.setItem(key, String(paused)) } catch { /* This session still honours the preference. */ }
  emit()
}

/** One user choice across all the working sculptures and the 27 stage worlds. */
export function useIllustrationPause() {
  return [useSyncExternalStore(listen, () => paused, () => true), setPaused] as const
}
