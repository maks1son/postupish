// A 3:2 sheet, optically centred in the actual canvas. Changing the device
// no longer swaps the piece, its perspective, or the playhead.
export const actPositions = { wide: 0, mid: .48, end: .85 } as const
export type Aperture = keyof typeof actPositions
export const apertureSize = [960, 640] as const
export const coverSize = [768, 512] as const

export function apertureAt(progress: number): Aperture {
  return progress >= .72 ? 'end' : progress >= .32 ? 'mid' : 'wide'
}

// Both the code loader and the renderer should see the same piece of paper.
// The mobile header includes the safe-area inset and can change on rotation.
const threshold = .15
const pageHead = (node: HTMLElement) => node.closest('.product-app')?.querySelector<HTMLElement>('.p-topbar')
const covered = (head?: HTMLElement | null) => Math.ceil(head?.getBoundingClientRect().height ?? 0)

export function apertureVisible(node: HTMLElement) {
  const box = node.getBoundingClientRect()
  const top = Math.max(covered(pageHead(node)), box.top)
  const width = Math.max(0, Math.min(innerWidth, box.right) - Math.max(0, box.left))
  const height = Math.max(0, Math.min(innerHeight, box.bottom) - top)
  return box.width > 0 && box.height > 0 && width * height >= box.width * box.height * threshold
}

export function observeAperture(node: HTMLElement, onChange: (visible: boolean) => void) {
  let head: HTMLElement | null | undefined
  let observer: IntersectionObserver | undefined, previous = -1, released = false
  function measure() {
    if (released) return
    // Compact navigation inserts the header; the wide layout removes it.
    const current = pageHead(node)
    if (current !== head) {
      if (head) resize.unobserve(head)
      if (current) resize.observe(current)
      head = current
    }
    const inset = covered(head)
    if (previous === inset) return
    previous = inset
    observer?.disconnect()
    // In an embedded visit the browser's implicit root is the *outer*
    // page. Measure the sticky header against the canvas's own document.
    // Otherwise a strip under that header can prevent the true entry edge.
    observer = new IntersectionObserver((entries, source) => {
      if (released || source !== observer) return
      const entry = entries.at(-1)
      onChange(!!entry?.isIntersecting && entry.intersectionRatio >= threshold)
    }, { root: node.ownerDocument, threshold, rootMargin: '-' + inset + 'px 0px 0px' })
    observer.observe(node)
  }
  const resize = new ResizeObserver(measure)
  resize.observe(node)
  measure()
  return () => {
    released = true
    resize.disconnect()
    observer?.disconnect()
  }
}
