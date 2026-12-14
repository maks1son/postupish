import { useLayoutEffect, useRef, type RefObject } from 'react'
import { useIllustrationPause } from './motion-preference'

/**
 * Move the small registration mark, never the navigation button or page.
 * Read its current position before interrupting: another choice mid-flight
 * should continue from the ink on screen, not the last destination.
 */
export function useSectionMotion(root: RefObject<HTMLElement | null>, section: string) {
  const [paused] = useIllustrationPause()
  const current = useRef<HTMLElement | null>(null)
  const flight = useRef<Animation | undefined>(undefined)

  useLayoutEffect(() => {
    const node = root.current
    if (!node) return
    node.toggleAttribute('data-motion-paused', paused)
    const previous = current.current
    const next = node.querySelector<HTMLElement>('.p-sidebar .orbit-nav-item[aria-current="page"]')
    current.current = next

    // A mobile sheet has a two-column layout and closes on selection.
    // Without pseudo-element support the CSS marker changes immediately.
    if (!next || !previous?.isConnected || previous === next || paused ||
        !matchMedia('(min-width: 1081px) and (prefers-reduced-motion: no-preference)').matches ||
        typeof KeyframeEffect === 'undefined' || !('pseudoElement' in KeyframeEffect.prototype) ||
        typeof DOMMatrixReadOnly === 'undefined' || typeof next.animate !== 'function') {
      flight.current?.cancel()
      return
    }
    const before = previous.getBoundingClientRect()
    const after = next.getBoundingClientRect()
    const transform = getComputedStyle(previous, '::before').transform
    const offset = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42
    const travel = before.top - after.top + (before.height - after.height) / 2 + offset
    flight.current?.cancel()
    // The compressed desktop footer arranges destinations horizontally.
    if (Math.abs(travel) < 1 || Math.abs(before.left - after.left) > 1) return
    const stretch = Math.min(1.7, 1 + Math.abs(travel) / 270)
    flight.current = next.animate([
      { transform: 'translateY(' + travel + 'px)' },
      { transform: 'translateY(' + travel * .48 + 'px) scaleY(' + stretch + ')', offset: .48 },
      { transform: 'translateY(0)' },
    ], {
      pseudoElement: '::before',
      duration: Math.min(260, 145 + Math.abs(travel) * .32),
      easing: 'cubic-bezier(.25,.68,.26,1)',
    })
  }, [root, section, paused])
}
