/**
 * The visual document has one extra length only while a story is playing.
 * Positions are document pixels (below any sticky header), not wheel deltas.
 */
export type Track = { start: number; height: number; distance: number }

export function storyDistance(height: number, available: number, playing: boolean) {
  // A magnified page or a short landscape must never trap the last chapter
  // under the fold. The three chapter buttons still work without pinning.
  if (!playing || height <= 0 || height > available + .5) return 0
  return Math.round(Math.max(420, Math.min(1630, 1.4 * height)))
}

export function fraction(value: number) { return Math.min(1, Math.max(0, value)) }

/** Preserve the pose, the visible edge of a released scene or a line in the
 * schedule, whichever the student is actually looking at. No empty scroll
 * range remains behind or in front of a paused or reduced-motion scene. */
export function keepPlace(old: Track, next: Track, top: number, held: number) {
  const offset = top - old.start
  if (offset < -1) return top
  if (offset <= old.distance + 1) {
    const position = old.distance ? fraction(offset / old.distance) : fraction(held)
    return next.start + position * next.distance
  }
  const visible = old.height - (offset - old.distance)
  // Below the art, measure from the edge of the sheet instead of the film.
  return next.start + next.distance + next.height - visible
}

export function approach(current: number, target: number, milliseconds: number) {
  const next = target - (target - current) * Math.exp(-Math.max(0, milliseconds) / 43)
  return Math.abs(next - target) < .00025 ? target : next
}

type Bounds = { left: number; top: number; width: number; height: number }

/** Follow the actual 3:2 projection, not the transparent letterboxing.
 * The compact page is actionable as soon as the reader folds the story:
 * only the tail of the return can fit back into the small illustration. */
export function sheetMotion(from: Bounds, to: Bounds, opening: boolean, stacked: boolean) {
  const image = (r: Bounds) => Math.min(r.width, r.height * 1.5)
  const width = image(to), previous = image(from)
  if (!width || !previous) return
  const dx = from.left - to.left + (from.width - to.width) / 2
  const dy = from.top - to.top + (from.height - to.height) / 2
  const travel = Math.max(1, Math.abs(dx), Math.abs(dy), Math.abs(previous - width) / 2)
  const tail = opening ? 1 : Math.min(1, .24 * to.height / travel)
  const pose = (x: number, y = x) => ({
    transform: `translate(${dx * x}px,${dy * y}px) scale(${1 + (previous / width - 1) * x})`,
  })
  // A portrait spread opens downwards first, then fills the width below
  // the title. Sample the arc once; the browser runs it off the scroll path.
  const frames = opening && stacked && dy < 0
    ? Array.from({ length: 13 }, (_, i) => pose(1 - (i / 12) ** 2, (1 - i / 12) ** 1.5))
    : [pose(tail), pose(0)]
  return {
    frames,
    duration: opening ? Math.min(510, 320 + travel * .45) : 245,
    easing: opening ? 'cubic-bezier(.26,.34,.24,1)' : 'cubic-bezier(.18,.72,.24,1)',
  }
}
