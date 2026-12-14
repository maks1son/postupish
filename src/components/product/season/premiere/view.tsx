import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { sitePath } from '@/lib/site-path'
import { apertureAt, apertureSize, apertureVisible, coverSize, observeAperture } from './aperture'

const image = (subject: string) => sitePath(`images/season-premiere/${subject}.webp`)
const stills = ['wide', 'mid', 'end'] as const
const stillFor = (subject: string, index = 0) => sitePath(`images/season-premiere/open/${stills[index] ?? 'wide'}/${subject}.webp`)

// Unlike the gallery cover, the frame under a warming renderer should be
// the same instant, angle and size as its first draw.
function Opening({ subject, progress }: { subject: string; progress: RefObject<number> }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const node = ref.current!
    const shape = apertureAt(progress.current)
    const src = sitePath(`images/season-premiere/open/${shape}/${subject}.webp`)
    node.style.backgroundImage = `url("${src}")`
  }, [subject, progress])
  return <div className="season-premiere-opening" ref={ref} />
}

export function PremierePoster({ subject, className, eager = false, beat }: {
  subject: string; className?: string; eager?: boolean; beat?: number
}) {
  const [backup, setBackup] = useState('')
  const src = beat === undefined ? image(subject) : stillFor(subject, beat)
  const [width, height] = beat === undefined ? coverSize : apertureSize
  return <div className={className} aria-hidden="true">
    <img src={backup === src ? stillFor(subject) : src} alt="" width={width} height={height}
      loading={eager ? 'eager' : 'lazy'} decoding="async" fetchPriority={eager ? 'high' : 'auto'} onError={() => setBackup(src)} />
  </div>
}

type Props = {
  subject: string
  progress: RefObject<number>
  paused: boolean
  reducedMotion: boolean
  stillBeat?: number
  onFallback: (subject: string) => void
}

export default function PremiereView({ subject, progress, paused, reducedMotion, stillBeat, onFallback }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const pause = useRef(paused)
  const [ready, setReady] = useState(false)
  // Keep the frame of a running world on Pause. When entering an already
  // paused world, the authored still is enough and Three need not start.
  const [enabled, setEnabled] = useState(!paused)
  useLayoutEffect(() => {
    pause.current = paused
    if (!paused) setEnabled(true)
  }, [paused])
  useEffect(() => {
    const node = host.current
    if (!node || reducedMotion || !enabled) return
    if (typeof IntersectionObserver === 'undefined' || typeof ResizeObserver === 'undefined') {
      onFallback(subject)
      return
    }
    // An off-screen illustration must not start a GPU just because the user
    // can still see the very last edge of its caption or the mobile header.
    let cancelled = false, inView = false, frame = 0
    let stop: (() => void) | undefined
    const fail = () => {
      if (cancelled) return
      setReady(false)
      onFallback(subject)
    }
    // On a direct visit to urgent dates or the gallery, never load Three.
    // The poster and all actions are already usable while the chunk arrives.
    function start() {
      frame = 0
      if (!inView || document.hidden || cancelled) return
      if (!apertureVisible(node!)) return
      release()
      document.removeEventListener('visibilitychange', enter)
      void import('./renderer').then(module => {
        if (cancelled) return
        stop = module.mountPremiere(node!, subject, () => progress.current, () => pause.current, () => { if (!cancelled) setReady(true) }, fail)
      }).catch(fail)
    }
    function enter() {
      if (!frame && inView && !document.hidden && !cancelled) frame = requestAnimationFrame(start)
    }
    const release = observeAperture(node, visible => {
      inView = visible
      enter()
    })
    document.addEventListener('visibilitychange', enter)
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      release()
      document.removeEventListener('visibilitychange', enter)
      stop?.()
    }
  }, [subject, progress, reducedMotion, enabled, onFallback])
  return <div className="season-premiere-world" data-live={ready && !reducedMotion ? 'true' : undefined} aria-hidden="true">
    {/* A paused scene change also uses the retained playhead. The gallery
        cover can show a different act and belongs only to a static preview. */}
    {!ready && (reducedMotion
      ? <PremierePoster subject={subject} beat={stillBeat} className="season-premiere-poster" eager />
      : <Opening subject={subject} progress={progress} />)}
    <div ref={host} className="season-premiere-render" />
  </div>
}
