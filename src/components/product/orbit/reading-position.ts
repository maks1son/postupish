/**
 * A list can be longer than the first layout: the student's documents arrive
 * from IndexedDB after mount. Restore when the list is ready, but never fight
 * a new wheel, touch or keyboard gesture. Store only a number per history
 * entry, not a document name, query or a new persistent profile preference.
 */
export function readingPosition(content: HTMLElement, isCurrent: () => boolean) {
  const saved = history.state?.shellTop
  const top = Number.isFinite(saved) ? Math.max(0, saved) : 0
  let resize: ResizeObserver | undefined
  let timer = 0
  const input = new AbortController()
  function stopRestoring() {
    resize?.disconnect()
    resize = undefined
    clearTimeout(timer)
    input.abort()
  }
  function restore() {
    if (!isCurrent()) return stopRestoring()
    window.scrollTo({ top, behavior: 'instant' })
    if (Math.abs(window.scrollY - top) < 1) stopRestoring()
  }
  restore()
  if (!input.signal.aborted && typeof ResizeObserver !== 'undefined') {
    resize = new ResizeObserver(restore)
    resize.observe(content)
    for (const name of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
      window.addEventListener(name, stopRestoring, { signal: input.signal, passive: true, capture: true })
    }
    timer = window.setTimeout(stopRestoring, 1800)
  }

  const remember = () => {
    if (resize || !content.isConnected || !isCurrent()) return
    const shellTop = Math.max(0, Math.round(window.scrollY))
    if (history.state?.shellTop !== shellTop) history.replaceState({ ...history.state, shellTop }, '')
  }
  window.addEventListener('scrollend', remember)
  window.addEventListener('pagehide', remember)
  return () => {
    stopRestoring()
    window.removeEventListener('scrollend', remember)
    window.removeEventListener('pagehide', remember)
  }
}
