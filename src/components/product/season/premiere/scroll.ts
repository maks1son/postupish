import { useCallback, useLayoutEffect, useRef } from 'react'
import { artIds } from '../art'
import { actPositions } from './aperture'
import { approach, fraction, keepPlace, sheetMotion, storyDistance, type Track } from './playhead'
import '@/styles/season-premiere-motion.css'

type Motion = { paused: boolean; reducedMotion: boolean; expanded: boolean; stillBeat?: number }
const cuts = [0, .32, .72, 1]
const marks = [actPositions.wide, actPositions.mid, actPositions.end]

// Protect the printed lines and actions with a stationary window. A moving
// clip-path can lag the GPU transform by one frame in some browsers.
function hinge(art: HTMLElement, stage: HTMLElement, before: DOMRect, opening: boolean) {
  if (!CSS.supports('clip-path', 'polygon(evenodd, 0 0, 100% 0, 0 100%)')) return
  const box = art.getBoundingClientRect()
  const page = stage.getBoundingClientRect()
  const copy = stage.querySelector<HTMLElement>('.season-premiere-copy')
  const header = copy?.getBoundingClientRect()
  const stacked = !!header?.width && header.bottom <= box.top + 1
  const motion = sheetMotion(before, box, opening, stacked)
  if (!motion) return

  const bleed = Math.max(0, page.left - box.left, box.right - page.right)
  const point = (x: number, y: number) =>
    Math.round(x - page.left + bleed) + 'px ' + Math.round(y - page.top) + 'px'
  const hole = [point(box.right, box.bottom), point(box.left, box.bottom)]
  let edge = box.left, top = opening ? page.top : box.top
  if (opening && stacked && copy) {
    for (const button of copy.querySelectorAll('button')) top = Math.max(top, button.getBoundingClientRect().bottom + 4)
    // Measure individual lines, not the full-width blocks: an illustration
    // can still pass to the right of a short caption below a long heading.
    const range = document.createRange()
    const labels = copy.querySelectorAll('h1 span, .season-premiere-lede')
    for (const label of [...labels].reverse()) {
      range.selectNodeContents(label)
      for (const rect of [...range.getClientRects()].reverse()) {
        const next = Math.min(box.right, rect.right + 6)
        if (next <= edge) continue
        const y = Math.min(box.top, rect.bottom + 4)
        hole.push(point(edge, y), point(next, y))
        edge = next
      }
    }
    top = Math.min(top, box.top)
  }
  hole.push(point(edge, top), point(box.right, top), hole[0])
  stage.style.setProperty('--pp-bleed', -bleed + 'px')
  stage.style.setProperty('--pp-window', hole.join(','))
  stage.toggleAttribute('data-hinge', true)

  const { frames, duration, easing } = motion
  const animation = art.animate(frames, { duration, easing })
  function clear() {
    animation.onfinish = null
    window.removeEventListener('resize', cancel)
    stage.removeAttribute('data-hinge')
    stage.style.removeProperty('--pp-window')
    stage.style.removeProperty('--pp-bleed')
  }
  function cancel() { animation.cancel(); clear() }
  animation.onfinish = clear
  window.addEventListener('resize', cancel, { once: true, passive: true })
  return { cancel }
}

/**
 * The illustration stays on the page. Only «Открыть историю» borrows any
 * scroll distance. No touch/wheel interception, snap points or nested scroller.
 */
export function usePremiereScroll({ paused, reducedMotion, expanded, stillBeat = 0 }: Motion) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const progress = useRef<number>(0)
  const track = useRef<Track | null>(null)
  const seek = useRef<((index: number, instant?: boolean) => void) | null>(null)
  const goToBeat = useCallback((index: number, instant?: boolean) => seek.current?.(index, instant), [])
  const opening = useRef<DOMRect | null>(null)

  // A motionless reader selects real stills in React. Keep the corresponding
  // position for a later return to motion, without owning their aria-current.
  useLayoutEffect(() => {
    if (reducedMotion) progress.current = expanded ? marks[stillBeat] ?? 0 : 0
  }, [expanded, reducedMotion, stillBeat])

  useLayoutEffect(() => {
    const wrap = wrapperRef.current
    const stage = stageRef.current
    if (!wrap || !stage) return
    const art = stage.querySelector<HTMLElement>('.season-premiere-art')
    const playing = !paused && !reducedMotion
    let entrance: Pick<Animation, 'cancel'> | undefined
    const capture = (event: MouseEvent | KeyboardEvent) => {
      const trigger = expanded ? '.season-premiere-edition button' : '.season-read, .season-premiere-art'
      const clicked = event.type === 'click' && event.target instanceof Element && event.target.closest(trigger)
      const escape = expanded && event instanceof KeyboardEvent && event.key === 'Escape'
      if ((clicked || escape) && art) opening.current = art.getBoundingClientRect()
    }
    const before = opening.current
    opening.current = null
    if (playing && art?.animate) {
      if (before) {
        // The explicit unfold/fold action returns to the top of the spread.
        // Resolve it before measuring, including from a pinned final act.
        if (window.scrollY) window.scrollTo({ top: 0, behavior: 'instant' })
        entrance = hinge(art, stage, before, expanded)
      }
      wrap.addEventListener('click', capture, true)
      if (expanded) wrap.addEventListener('keydown', capture, true)
    }

    let frames = stage.querySelectorAll<HTMLElement>('[data-frame]')
    let active = -1
    function paint(p: number) {
      progress.current = p
      if (!expanded || reducedMotion) return
      const slot = p < cuts[1] ? 0 : p < cuts[2] ? 1 : 2
      if (slot !== active) {
        active = slot
        wrap!.dataset.act = String(slot + 1)
        frames.forEach((frame, i) => {
          const button = frame.querySelector('button')
          if (i === slot) button?.setAttribute('aria-current', 'step')
          else button?.removeAttribute('aria-current')
          frame.style.setProperty('--pp-part', i < slot ? '1' : '0')
        })
      }
      const part = fraction((p - cuts[slot]) / (cuts[slot + 1] - cuts[slot]))
      frames[slot]?.style.setProperty('--pp-part', part.toFixed(5))
      wrap!.style.setProperty('--pp-progress', p.toFixed(5))
    }

    // One observer, no timers on a cut. A new world has its own caption
    // nodes but keeps the active chapter and the student's reading position.
    const subjects = !reducedMotion && typeof MutationObserver !== 'undefined' ? new MutationObserver(records => {
      if (playing && art?.animate) {
        const index = (name?: string | null) => artIds.findIndex(id => id === name)
        const delta = index(wrap.dataset.world) - index(records[0].oldValue)
        const side = delta === -1 || delta === artIds.length - 1 ? -1 : 1
        entrance?.cancel()
        entrance = art.animate([
          { transform: 'translateX(' + side * 4 + 'px) scale(.965)', opacity: .76 },
          { transform: 'none', opacity: 1 },
        ], { duration: 240, easing: 'cubic-bezier(.18,.72,.24,1)' })
      }
      if (!expanded) return
      frames = stage.querySelectorAll<HTMLElement>('[data-frame]')
      active = -1
      paint(progress.current)
    }) : undefined
    subjects?.observe(wrap, { attributes: true, attributeOldValue: true, attributeFilter: ['data-world'] })
    function release() {
      entrance?.cancel()
      subjects?.disconnect()
      wrap?.removeEventListener('click', capture, true)
      wrap?.removeEventListener('keydown', capture, true)
    }

    if (!expanded) {
      track.current = null
      wrap.removeAttribute('data-pinned')
      if (!reducedMotion) wrap.removeAttribute('data-act')
      for (const key of ['height', 'distance', 'inset', 'progress']) wrap.style.removeProperty('--pp-' + key)
      if (playing) progress.current = 0
      return release
    }

    let target = progress.current
    let raf = 0, last = 0
    const stop = () => {
      if (raf) cancelAnimationFrame(raf)
      last = raf = 0
    }
    function step(time: number) {
      raf = 0
      const next = approach(progress.current, target, last ? time - last : 16)
      paint(next)
      if (next === target) { last = 0; return }
      last = time
      raf = requestAnimationFrame(step)
    }
    function aim(value: number, instant: boolean) {
      target = value
      if (instant) {
        stop()
        if (value !== progress.current || active === -1) paint(value)
      } else if (target !== progress.current && !raf) raf = requestAnimationFrame(step)
    }
    // The common scroll path only reads scrollY. It never writes it.
    function align(instant: boolean) {
      const strip = track.current
      if (!strip?.distance || document.hidden) return
      const value = fraction((window.scrollY - strip.start) / strip.distance)
      const jump = Math.abs(value - progress.current) > .3
      aim(value, instant || jump || value === 0 || value === 1)
    }
    const measure = () => {
      const old = track.current
      const inset = document.querySelector('.p-topbar')?.getBoundingClientRect().height ?? 0
      const height = stage.getBoundingClientRect().height
      const start = window.scrollY + wrap.getBoundingClientRect().top - inset
      const distance = storyDistance(height, document.documentElement.clientHeight - inset, playing)
      const next = { start, height, distance }
      const savedY = window.scrollY
      track.current = next
      wrap.style.setProperty('--pp-height', height + 'px')
      wrap.style.setProperty('--pp-distance', distance + 'px')
      wrap.style.setProperty('--pp-inset', inset + 'px')
      wrap.toggleAttribute('data-pinned', !!distance)
      // A paused or reduced scene has no dead range. When a resize changes
      // the length, keep the same shot or the same row below it in sight.
      if (old && (old.distance !== distance || old.height !== height || Math.abs(old.start - start) > .5)) {
        const y = keepPlace(old, next, savedY, progress.current)
        if (Math.abs(y - savedY) >= .5) window.scrollTo({ top: y, behavior: 'instant' })
      }
      if (distance) align(true)
      else if (!reducedMotion) paint(progress.current)
    }
    measure()
    if (!playing) return release

    seek.current = (index, instant) => {
      const strip = track.current
      if (!strip || marks[index] === undefined) return
      if (instant) {
        // A new story starts with its introduction. Cancel a previous seek,
        // including a button-triggered jump on a very short screen.
        aim(marks[index], true)
        if (strip.distance) window.scrollTo({ top: strip.start + marks[index] * strip.distance, behavior: 'instant' })
      } else if (strip.distance) {
        window.scrollTo({ top: strip.start + marks[index] * strip.distance, behavior: 'smooth' })
      } else {
        // With zoom or a short viewport the controls cue a shot directly.
        aim(marks[index], false)
      }
    }
    const onScroll = () => align(false)
    const visibility = () => { if (document.hidden) stop(); else align(true) }
    const size = new ResizeObserver(measure)
    size.observe(stage)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', measure, { passive: true })
    window.addEventListener('pageshow', measure)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      seek.current = null
      stop()
      release()
      size.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measure)
      window.removeEventListener('pageshow', measure)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [expanded, paused, reducedMotion])

  return { wrapperRef, stageRef, progress, goToBeat }
}
