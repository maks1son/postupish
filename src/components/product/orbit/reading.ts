const editing = 'input:not([type="checkbox"], [type="radio"], [type="button"], [type="submit"]), textarea, select, [contenteditable="true"]'
const dialog = '[role="dialog"], [role="alertdialog"], [aria-modal="true"], dialog'
const visibleDialog = ':is(' + dialog + '):not([hidden],[inert],[aria-hidden="true"],dialog:not([open]))'

/**
 * An open overlay takes the stage. In a field we hold while typing, not as
 * long as the caret stays parked there (forms often autofocus). This is
 * distinct from Pause and never changes scroll distance or writes storage.
 */
export function observeReading(onChange: (held: boolean) => void) {
  let held: boolean | undefined, disposed = false, writing = 0
  function sync() {
    if (disposed) return
    const next = !!writing || !!document.querySelector(visibleDialog)
    if (next !== held) {
      held = next
      onChange(next)
    }
  }
  function release() {
    clearTimeout(writing)
    writing = 0
    sync()
  }
  function activity(event: Event) {
    if (!(event.target instanceof Element) || !event.target.matches(editing)) return
    clearTimeout(writing)
    writing = window.setTimeout(release, 1400)
    if (!held) sync()
  }
  function afterFocus() {
    queueMicrotask(() => {
      if (!disposed && !document.activeElement?.matches(editing)) release()
    })
  }
  const watch = new MutationObserver(changes => {
    for (const change of changes) {
      if (change.type === 'attributes') {
        if (held || (change.target as Element).matches(dialog)) { sync(); return }
        continue
      }
      for (const node of [...change.addedNodes, ...change.removedNodes]) {
        if (node instanceof HTMLElement && (node.matches(dialog) || node.querySelector(dialog))) {
          sync()
          return
        }
      }
    }
  })
  document.addEventListener('focusin', activity)
  document.addEventListener('input', activity)
  document.addEventListener('keydown', activity)
  document.addEventListener('focusout', afterFocus)
  watch.observe(document.body, {
    childList: true, subtree: true, attributeFilter: ['role', 'open', 'hidden', 'inert', 'aria-hidden', 'aria-modal'],
  })
  if (document.activeElement?.matches(editing)) writing = window.setTimeout(release, 1400)
  sync()
  return () => {
    disposed = true
    clearTimeout(writing)
    document.removeEventListener('focusin', activity)
    document.removeEventListener('input', activity)
    document.removeEventListener('keydown', activity)
    document.removeEventListener('focusout', afterFocus)
    watch.disconnect()
  }
}
